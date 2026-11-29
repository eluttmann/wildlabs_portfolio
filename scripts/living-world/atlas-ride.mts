// Atlas on-rails flythrough along El Capitan Meadow (Track B). Auth: the worldlabs CLI's saved login (or WLT_API_KEY).
//
//   node --env-file=.env.local scripts/living-world/atlas-ride.mts [--seed hero|meadow|<image>] [--run-id <id>] \
//     [--height 1.5|posed] [--speed 2.5] [--seconds 9] [--look-ahead 4] [--waypoints '[[0,0],[0,14],[-4,28]]'] \
//     [--gen-seed 42] [--prompt "<scene>"] [--render [--draft] --usd-estimate <usd>]
//
// 1. Pose (B-1): the seed becomes a 1280×720 pinhole view (a panorama is reprojected first), is uploaded and run
//    through images2PosedRGBD; the result lands in <run>/pose/operation.json with its depth. Cheap, and done once per
//    run folder: a second call reuses it.
// 2. Path (B-2): waypoints are [right, forward] from the posed camera on the floor, in scene units. The path tool
//    (src/living-world/camera-path.ts) turns them into one camera per frame at 24 fps; this writes path-request.json
//    and top-down.png (depth points and route seen from above). Without --render that's all: nothing is spent.
// 3. Render (--render): one atlasGenerate request for the whole path into its own attempt folder (<run>/final-N/ or
//    <run>/draft-N/): frames downloaded, ride.mp4 assembled, the 5 fixed eval frames copied to frame-1..5.png and
//    meta.json written. --draft renders a sparse preview (every 12th camera plus the eval cameras) to check framing;
//    never splice a draft into a final clip.
//
// Spend: every Atlas operation (pose included) goes through runTracked (atlas-ops.mts), which appends records to
// runs/atlas/spend.json before and after it runs and refuses it if the logged total plus its worst case passes $5.
// A pose counts at ATLAS_POSE_ASSUMED_USD; a render's worst case is --usd-estimate, read off the platform rate card and
// at least atlasFloorUsd(targets) ($0.01 a frame, so $0.22 for a draft and $2.16 for a 9-second final).
// `node scripts/living-world/atlas-spend.mts` shows the total and reconciles estimates against the Usage page.
//
// Run folders: ~/build/wildlabs-assets/living-world/runs/atlas/<run-id>/ (never in git).
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  type AtlasCamera,
  buildCameraPath,
  DEFAULT_EYE_HEIGHT,
  DEFAULT_LOOK_AHEAD,
  evalFrameIndices,
  FPS,
  type Ground,
  groundFrameOf,
  type Intrinsics,
  pathLength,
  type Quat,
  toWorld,
  type Vec3,
  yawPitchOf,
} from "../../src/living-world/camera-path.ts";
import { ATLAS_POSE_ASSUMED_USD, atlasFloorUsd, attemptFolder, decideAtlasOperation, spentUsd } from "../../src/living-world/atlas-spend.ts";
import { ATLAS_EVAL_CAP_USD } from "../../src/living-world/cost.ts";
import { ASSETS, AtlasFailed, AtlasRefused, type Json, readSpendLog, refusal, RUNS, runTracked, SPEND_FILE } from "./atlas-ops.mts";

const REPO = path.resolve(import.meta.dirname, "../..");
const GRID: [number, number] = [1280, 720];

/** Seeds we know, with how to turn their panorama into one pinhole view facing up the meadow toward El Capitan. */
const SEEDS: Record<string, { file: string; pano?: { hfov: number; yaw: number; viewHfov: number } }> = {
  hero: { file: path.join(REPO, "public/renders/yosemite-hero.webp"), pano: { hfov: 172, yaw: -30, viewHfov: 90 } },
  meadow: {
    file: path.join(ASSETS, "references/yosemite/eric/IMG_9486.jpg"),
    pano: { hfov: 191, yaw: -38, viewHfov: 90 },
  },
};

/** Forward up the meadow, easing left toward El Capitan. [right, forward] from the posed camera. */
const DEFAULT_WAYPOINTS: Ground[] = [[0, 0], [0, 14], [-4, 28]];

/** Scene, not camera move (atlas-flythrough: prompt describes the scene). */
const DEFAULT_PROMPT =
  "El Capitan Meadow in Yosemite Valley: dry golden grass, a worn dirt path, pines and black oaks, El Capitan's " +
  "granite face and Cathedral Rocks beyond, in light haze. Late afternoon, soft natural light, muted colours. " +
  "No people, no cars, no text.";

const { values } = parseArgs({
  options: {
    seed: { type: "string", default: "hero" },
    "run-id": { type: "string" },
    height: { type: "string", default: String(DEFAULT_EYE_HEIGHT) },
    speed: { type: "string", default: "2.5" },
    seconds: { type: "string", default: "9" },
    "look-ahead": { type: "string", default: String(DEFAULT_LOOK_AHEAD) },
    waypoints: { type: "string" },
    "gen-seed": { type: "string", default: "42" },
    prompt: { type: "string", default: DEFAULT_PROMPT },
    render: { type: "boolean", default: false },
    draft: { type: "boolean", default: false },
    "usd-estimate": { type: "string" },
  },
});

const seedPreset = SEEDS[values.seed!];
const seedFile = seedPreset?.file ?? path.resolve(values.seed!);
const seedName = seedPreset ? values.seed! : path.parse(seedFile).name;
const runId = values["run-id"] ?? `${new Date().toISOString().slice(0, 10)}-${seedName}`;
const runDir = path.join(RUNS, runId);
const speed = Number(values.speed);
const seconds = Number(values.seconds);
const lookAhead = Number(values["look-ahead"]);
const genSeed = Number(values["gen-seed"]);
const waypointsRel: Ground[] = values.waypoints ? JSON.parse(values.waypoints) : DEFAULT_WAYPOINTS;

if (!existsSync(seedFile)) fail(`seed not found: ${seedFile}`);
if (!(seconds >= 8 && seconds <= 10)) fail("--seconds must be 8 to 10 (spec: an 8 to 10 second clip)");
if (!Array.isArray(waypointsRel) || waypointsRel.some((p) => !Array.isArray(p) || p.length !== 2)) {
  fail("--waypoints must be a JSON array of [right, forward] pairs");
}
mkdirSync(runDir, { recursive: true });

// ── 1. Pose ────────────────────────────────────────────────────────────────────────────────────────────────────────
interface PosedFrame {
  camera: { extrinsics: { position: Vec3; quaternion: Quat; coordinateSystem: string }; intrinsics: Intrinsics };
  centroidWorld?: Vec3;
  imageAsset: { assetId: string; path?: string };
  depth: { depthAsset: { assetId: string; path?: string }; confidenceAsset?: { assetId: string; path?: string } };
}

const poseDir = path.join(runDir, "pose");
const poseOpFile = path.join(poseDir, "operation.json");
if (!existsSync(poseOpFile)) {
  const seedJpg = path.join(runDir, "seed.jpg");
  prepareSeed(seedFile, seedJpg);
  const upload = cliJson(["assets", "upload", seedJpg, "--json"]);
  const assetId = pickId(upload);
  const request = { frames: [{ imageAsset: { assetId } }], targetResolution: GRID };
  writeJson(path.join(runDir, "pose-request.json"), request);
  const { operationId, record } = tracked({
    entry: `${runId}/pose`,
    runId,
    task: "images2PosedRGBD",
    kind: "pose",
    requestFile: path.join(runDir, "pose-request.json"),
    worstCaseUsd: ATLAS_POSE_ASSUMED_USD,
    frames: 1,
    timeoutSeconds: 600,
    submitFile: path.join(runDir, "pose-submit.json"),
  });
  cli(["operations", "download", operationId, "--out", poseDir]);
  log(`posed ${seedName}: operation ${operationId}, $${record.usd.toFixed(3)} (${record.source})`);
} else {
  log(`reusing pose in ${path.relative(ASSETS, poseDir)}`);
}
const poseOp = readJson(poseOpFile);
const posed = ((poseOp.response ?? poseOp) as { frames: PosedFrame[] }).frames[0];
const posedCam = posed.camera;
const posedHeight = posedCam.extrinsics.position[1];
const { pitch, yaw } = yawPitchOf(posedCam.extrinsics.quaternion);
const depthFile = path.join(poseDir, posed.depth.depthAsset.path ?? "frames_0_depth.exr");
const depth = readDepth(depthFile, posedCam.intrinsics);

// ── 2. Path ────────────────────────────────────────────────────────────────────────────────────────────────────────
const groundY = localGroundY();
const posedAboveGround = posedHeight - groundY;
const eyeHeight = values.height === "posed" ? posedAboveGround : Number(values.height);
const ground = groundFrameOf(posedCam.extrinsics);
const waypoints = waypointsRel.map((p) => toWorld(ground, p));
const cameras = buildCameraPath({
  waypoints,
  speed,
  seconds,
  lookAhead,
  eyeHeight,
  groundY,
  pitch,
  intrinsics: posedCam.intrinsics,
});
const evalIndices = evalFrameIndices(cameras.length);
const renderIndices = values.draft
  ? [...new Set([...cameras.keys()].filter((i) => i % 12 === 0).concat(evalIndices))].sort((a, b) => a - b)
  : [...cameras.keys()];
const targets = renderIndices.map((i) => round(cameras[i]));

const request = {
  contextFrames: [
    {
      imageAsset: { assetId: posed.imageAsset.assetId },
      depth: { depthAsset: { assetId: posed.depth.depthAsset.assetId } },
      camera: posedCam,
    },
  ],
  targetCameras: targets,
  prompt: values.prompt,
  returnDepth: false,
  modelParameters: { seed: genSeed },
};
writeJson(path.join(runDir, values.draft ? "path-request-draft.json" : "path-request.json"), request);
drawTopDown(path.join(runDir, "top-down.png"));

const summary = {
  runId,
  seed: { name: seedName, file: seedFile, genSeed },
  posed: { height: r(posedHeight), aboveLocalGround: r(posedAboveGround), localGroundY: r(groundY), pitchDeg: r((pitch * 180) / Math.PI), yawDeg: r((yaw * 180) / Math.PI), fx: posedCam.intrinsics.fx },
  depth: depth.stats,
  path: {
    waypointsRel,
    length: r(pathLength(waypoints)),
    ridden: r((speed * (cameras.length - 1)) / FPS),
    speed,
    seconds,
    fps: FPS,
    eyeHeight: r(eyeHeight),
    lookAhead,
    frames: cameras.length,
    evalIndices,
    draft: values.draft,
    targets: targets.length,
  },
};
writeJson(path.join(runDir, "path-summary.json"), summary);
log(`path: ${cameras.length} cameras, ${summary.path.ridden} units at eye height ${summary.path.eyeHeight}; ` +
  `posed camera ${summary.posed.aboveLocalGround} above the grass (${summary.posed.height} above Atlas's floor), ` +
  `${summary.posed.pitchDeg}° pitch; depth median ${depth.stats.median}, p90 ${depth.stats.p90}`);

if (!values.render) {
  log(`dry run: wrote ${path.relative(ASSETS, runDir)}/{path-request${values.draft ? "-draft" : ""}.json,top-down.png,path-summary.json}; nothing spent`);
  process.exit(0);
}

// ── 3. Render ──────────────────────────────────────────────────────────────────────────────────────────────────────
// Each render is its own attempt folder (draft-1, draft-2, final-1…) holding its request, operation, frames, clip and
// meta.json, so a draft never overwrites a final. Its worst case is --usd-estimate, read off the platform rate card.
const kind = values.draft ? "draft" : "final";
const attempt = attemptFolder(readdirSync(runDir), kind);
const attemptDir = path.join(runDir, attempt);
const worstCaseUsd = Number(values["usd-estimate"]);
const requestFile = path.join(runDir, values.draft ? "path-request-draft.json" : "path-request.json");
const started = Date.now();
// runTracked checks again before submitting; checking here too keeps a refused render from leaving an empty folder.
const floorUsd = atlasFloorUsd(targets.length);
const precheck = decideAtlasOperation(readSpendLog(), worstCaseUsd, floorUsd);
if (!precheck.ok) fail(refusal(precheck.reason, precheck.spentUsd, worstCaseUsd, floorUsd));
mkdirSync(attemptDir, { recursive: true });
copyFileSync(requestFile, path.join(attemptDir, "request.json"));
const { op: pathOp, operationId: pathOpId, record } = tracked({
  entry: `${runId}/${attempt}`,
  runId,
  task: "atlasGenerate",
  kind,
  requestFile: path.join(attemptDir, "request.json"),
  worstCaseUsd,
  frames: targets.length,
  timeoutSeconds: 1800,
  submitFile: path.join(attemptDir, "operation-submit.json"),
});
const framesDir = path.join(attemptDir, "frames");
cli(["operations", "download", pathOpId, "--out", framesDir]);
const frameFiles = readdirSync(framesDir).filter((f) => /^frames_\d+_image\.(jpe?g|png|webp)$/.test(f)).sort();
if (frameFiles.length !== targets.length) fail(`expected ${targets.length} frames, got ${frameFiles.length} (spend is logged)`);

const ext = path.extname(frameFiles[0]);
const mp4 = path.join(attemptDir, values.draft ? "ride-draft.mp4" : "ride.mp4");
const fps = values.draft ? 2 : FPS;
run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-framerate", String(fps), "-pattern_type", "glob", "-i",
  path.join(framesDir, `frames_*_image${ext}`), "-c:v", "libx264", "-pix_fmt", "yuv420p", mp4]);
evalIndices.forEach((index, i) => {
  const src = path.join(framesDir, frameFiles[renderIndices.indexOf(index)]);
  run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", src, path.join(attemptDir, `frame-${i + 1}.png`)]);
});
const meta = {
  ...summary,
  ts: new Date().toISOString(),
  attempt,
  kind,
  operations: { pose: pickId(readJson(path.join(runDir, "pose-submit.json"), {}), true), path: pathOpId },
  frameCount: frameFiles.length,
  seconds: values.draft ? null : cameras.length / FPS,
  wallSeconds: Math.round((Date.now() - started) / 1000),
  promptUsed: (pathOp.response as { promptUsed?: string } | undefined)?.promptUsed ?? null,
  cost: { source: record.source, usd: record.usd, credits: record.credits, worstCaseUsd, spendLog: SPEND_FILE },
  evalFrames: evalIndices.map((index, i) => ({ frame: index, file: `frame-${i + 1}.png` })),
  video: path.basename(mp4),
};
writeJson(path.join(attemptDir, "meta.json"), meta);
log(`rendered ${frameFiles.length} frames in ${meta.wallSeconds}s → ${path.relative(ASSETS, mp4)}; ` +
  `$${record.usd.toFixed(3)} (${record.source}); Atlas pot left $${(ATLAS_EVAL_CAP_USD - spentUsd(readSpendLog())).toFixed(3)}`);

// ── helpers ────────────────────────────────────────────────────────────────────────────────────────────────────────
function log(message: string): void {
  console.log(`[atlas-ride] ${message}`);
}

function fail(message: string): never {
  console.error(`[atlas-ride] ${message}`);
  process.exit(1);
}

function run(cmd: string, args: string[], capture = false): string {
  const result = spawnSync(cmd, args, { encoding: "utf8", stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit", maxBuffer: 1 << 30 });
  if (result.status !== 0) fail(`${cmd} ${args[0]} ${args[1] ?? ""} exited ${result.status}: ${(result.stderr ?? "").slice(0, 400)}`);
  return result.stdout ?? "";
}

function cli(args: string[]): string {
  return run("worldlabs", args, true);
}

function cliJson(args: string[]): Json {
  const out = cli(args);
  const start = out.indexOf("{");
  if (start < 0) fail(`worldlabs ${args.slice(0, 2).join(" ")} printed no JSON`);
  return JSON.parse(out.slice(start)) as Json;
}

function pickId(json: Json, optional: true): string | null;
function pickId(json: Json): string;
function pickId(json: Json, optional = false): string | null {
  const id = json.id ?? (json.asset as Json | undefined)?.id ?? json.assetId ?? json.operationId;
  if (typeof id === "string") return id.split("/").at(-1)!;
  if (optional) return null;
  fail(`no id in ${Object.keys(json).join(", ")}`);
}

/** runTracked, printing a refusal or failure and stopping (the spend log already holds the record). */
function tracked(input: Parameters<typeof runTracked>[0]) {
  try {
    return runTracked(input);
  } catch (error) {
    if (error instanceof AtlasRefused || error instanceof AtlasFailed) fail(error.message);
    throw error;
  }
}

function readJson(file: string, fallback?: Json): Json {
  if (!existsSync(file) && fallback) return fallback;
  return JSON.parse(readFileSync(file, "utf8")) as Json;
}

function writeJson(file: string, value: unknown): void {
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function r(n: number, places = 3): number {
  return Math.round(n * 10 ** places) / 10 ** places;
}

function round(camera: AtlasCamera): AtlasCamera {
  return {
    extrinsics: {
      position: camera.extrinsics.position.map((v) => r(v, 5)) as Vec3,
      quaternion: camera.extrinsics.quaternion.map((v) => r(v, 6)) as Quat,
      coordinateSystem: "rub",
    },
    intrinsics: camera.intrinsics,
  };
}

/** A pinhole 1280×720 JPEG: a panorama is reprojected to a flat view; anything else is scaled and center-cropped. */
function prepareSeed(src: string, out: string): void {
  const [w, h] = GRID;
  const p = seedPreset?.pano;
  const filter = p
    ? (() => {
        const ivFov = (2 * Math.atan((imageSize(src)[1] * ((p.hfov * Math.PI) / 180)) / (2 * imageSize(src)[0])) * 180) / Math.PI;
        const vFov = (2 * Math.atan((Math.tan((p.viewHfov * Math.PI) / 360) * h) / w) * 180) / Math.PI;
        return `v360=input=cylindrical:output=flat:ih_fov=${p.hfov}:iv_fov=${r(ivFov, 2)}:h_fov=${p.viewHfov}:` +
          `v_fov=${r(vFov, 2)}:yaw=${p.yaw}:w=${w}:h=${h}:interp=lanczos`;
      })()
    : `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`;
  run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", src, "-vf", filter, "-frames:v", "1", "-q:v", "2", out]);
}

function imageSize(file: string): [number, number] {
  const out = run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", file], true);
  const [w, h] = out.trim().split(",").map(Number);
  return [w, h];
}

/** Depth EXR → floats via ffmpeg (half floats, decoded here; no EXR library needed). */
function readDepth(file: string, k: Intrinsics) {
  const raw = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "grayf16le", "-"], { maxBuffer: 1 << 30 });
  if (raw.status !== 0) fail(`could not read depth ${file}`);
  const halves = new Uint16Array(raw.stdout.buffer, raw.stdout.byteOffset, raw.stdout.byteLength / 2);
  if (halves.length !== k.width * k.height) fail(`depth is ${halves.length} values, expected ${k.width}×${k.height}`);
  const data = Float32Array.from(halves, halfToFloat);
  const valid = Array.from(data).filter((d) => Number.isFinite(d) && d > 0).sort((a, b) => a - b);
  const pct = (q: number) => r(valid[Math.floor(q * (valid.length - 1))] ?? NaN, 2);
  return { data, stats: { validFraction: r(valid.length / data.length), p10: pct(0.1), median: pct(0.5), p90: pct(0.9) } };
}

function halfToFloat(h: number): number {
  const sign = h & 0x8000 ? -1 : 1;
  const exp = (h >> 10) & 0x1f;
  const frac = h & 0x3ff;
  if (exp === 0) return sign * 2 ** -14 * (frac / 1024);
  if (exp === 31) return frac ? NaN : sign * Infinity;
  return sign * 2 ** (exp - 15) * (1 + frac / 1024);
}

/** A depth pixel in world coordinates (conventions.md: camera axes, then the camera-to-world pose). */
function unproject(u: number, v: number, d: number): Vec3 {
  const k = posedCam.intrinsics;
  const [qx, qy, qz, qw] = posedCam.extrinsics.quaternion;
  const [x, y, z] = [((u - k.cx) / k.fx) * d, (-(v - k.cy) / k.fy) * d, -d];
  // v' = v + w·t + q×t with t = 2(q×v).
  const t = [2 * (qy * z - qz * y), 2 * (qz * x - qx * z), 2 * (qx * y - qy * x)];
  const [px, py, pz] = posedCam.extrinsics.position;
  return [
    px + x + qw * t[0] + (qy * t[2] - qz * t[1]),
    py + y + qw * t[1] + (qz * t[0] - qx * t[2]),
    pz + z + qw * t[2] + (qx * t[1] - qy * t[0]),
  ];
}

/**
 * The ground at the camera's feet: the median height of the depth points in the bottom-middle of the frame. Atlas's
 * y = 0 floor fits the whole scene; in a meadow under cliffs it can sit far below the grass the ride is on.
 */
function localGroundY(): number {
  const k = posedCam.intrinsics;
  const heights: number[] = [];
  for (let v = Math.floor(k.height * 0.85); v < k.height; v += 2) {
    for (let u = Math.floor(k.width * 0.25); u < k.width * 0.75; u += 4) {
      const d = depth.data[v * k.width + u];
      if (Number.isFinite(d) && d > 0) heights.push(unproject(u, v, d)[1]);
    }
  }
  if (heights.length === 0) return 0;
  heights.sort((a, b) => a - b);
  return heights[Math.floor(heights.length / 2)];
}

/** The scene from above: depth points (x, z) in grey, the route in red, eval cameras in blue, the seed camera green. */
function drawTopDown(out: string): void {
  const size = 900;
  const img = new Uint8Array(size * size * 3).fill(250);
  const k = posedCam.intrinsics;
  const [px, , pz] = posedCam.extrinsics.position;
  const pts: Ground[] = [];
  for (let v = 0; v < k.height; v += 4) {
    for (let u = 0; u < k.width; u += 4) {
      const d = depth.data[v * k.width + u];
      if (!(Number.isFinite(d) && d > 0)) continue;
      const [wx, , wz] = unproject(u, v, d);
      pts.push([wx, wz]);
    }
  }
  // Frame the route and the near scene: out to 3× the route's reach (far cliffs are hundreds of units away).
  const reach = Math.max(...waypoints.map(([x, z]) => Math.hypot(x - px, z - pz)), 10) * 3;
  const scale = size / (2 * reach);
  const toPx = ([x, z]: Ground): [number, number] => [Math.round(size / 2 + (x - px) * scale), Math.round(size * 0.85 + (z - pz) * scale)];
  const dot = (p: Ground, rgb: number[], radius = 0) => {
    const [cx, cy] = toPx(p);
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        const [x, y] = [cx + dx, cy + dy];
        if (x >= 0 && y >= 0 && x < size && y < size) img.set(rgb, (y * size + x) * 3);
      }
    }
  };
  pts.forEach((p) => dot(p, [150, 150, 150]));
  cameras.forEach((c) => dot([c.extrinsics.position[0], c.extrinsics.position[2]], [210, 40, 40], 1));
  evalIndices.forEach((i) => dot([cameras[i].extrinsics.position[0], cameras[i].extrinsics.position[2]], [30, 80, 220], 4));
  dot([px, pz], [20, 160, 60], 6);
  spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${size}x${size}`, "-i", "-", out], { input: img });
}
