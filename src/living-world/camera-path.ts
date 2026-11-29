/**
 * The Atlas flythrough's camera path: waypoints along the meadow's bike path become one Atlas camera per frame, at
 * constant speed and eye height, heading toward a point a few metres ahead so turns are eased in. Pure functions;
 * scripts/living-world/atlas-ride.mts feeds them the posed seed camera and writes the request.
 *
 * Atlas conventions (atlas-flythrough skill, references/conventions.md): poses are camera-to-world in "rub" axes
 * (+X right, +Y up, +Z back, so a camera looks down its own -Z), quaternions are [x, y, z, w], and after
 * images2PosedRGBD the world is Y-up with the floor at y = 0. Turning right is a negative rotation about +Y.
 * Distances are in the depth's units, which Atlas estimates from the image; treat them as metres, not measured.
 */

export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];
/** A point on the floor, [x, z] in Atlas world. */
export type Ground = [number, number];

export interface Intrinsics {
  width: number;
  height: number;
  fx: number;
  fy: number;
  cx: number;
  cy: number;
}

export interface AtlasCamera {
  extrinsics: { position: Vec3; quaternion: Quat; coordinateSystem: "rub" };
  intrinsics: Intrinsics;
}

export const FPS = 24;
export const DEFAULT_EYE_HEIGHT = 1.5;
/** How far ahead the camera looks, in scene units. Long enough to ease a bend, short enough to follow it. */
export const DEFAULT_LOOK_AHEAD = 4;
/** The 5 fixed eval frames (program.md): the same positions along every clip, so scores compare. */
export const EVAL_FRACTIONS = [0.1, 0.3, 0.5, 0.7, 0.9] as const;

export function frameCount(seconds: number, fps = FPS): number {
  return Math.round(seconds * fps);
}

export function evalFrameIndices(count: number): number[] {
  return EVAL_FRACTIONS.map((fraction) => Math.round(fraction * (count - 1)));
}

/** Yaw about world +Y (positive turns left), then pitch about the camera's own +X (negative looks down). */
export function quaternionFromYawPitch(yaw: number, pitch: number): Quat {
  const sy = Math.sin(yaw / 2);
  const cy = Math.cos(yaw / 2);
  const sp = Math.sin(pitch / 2);
  const cp = Math.cos(pitch / 2);
  // q_yaw ⊗ q_pitch with q_yaw = [0, sy, 0, cy] and q_pitch = [sp, 0, 0, cp].
  return [cy * sp, sy * cp, -sy * sp, cy * cp].map((v) => (Object.is(v, -0) ? 0 : v)) as Quat;
}

/** The direction a camera looks: its -Z axis in world coordinates. */
export function forwardOf([x, y, z, w]: Quat): Vec3 {
  return [-(2 * (x * z + w * y)), -(2 * (y * z - w * x)), -(1 - 2 * (x * x + y * y))];
}

export function yawPitchOf(quaternion: Quat): { yaw: number; pitch: number } {
  const [fx, fy, fz] = forwardOf(quaternion);
  return { yaw: Math.atan2(-fx, -fz), pitch: Math.asin(Math.max(-1, Math.min(1, fy))) };
}

/** Where the posed camera stands on the floor and which way it faces: the frame waypoints are written in. */
export interface GroundFrame {
  x: number;
  z: number;
  yaw: number;
}

export function groundFrameOf(pose: { position: Vec3; quaternion: Quat }): GroundFrame {
  return { x: pose.position[0], z: pose.position[2], yaw: yawPitchOf(pose.quaternion).yaw };
}

/** A waypoint written as [right, forward] from the posed camera, in Atlas world [x, z]. */
export function toWorld(frame: GroundFrame, [right, forward]: Ground): Ground {
  const s = Math.sin(frame.yaw);
  const c = Math.cos(frame.yaw);
  // Forward is (-sin yaw, -cos yaw); right is forward turned 90 degrees clockwise, (cos yaw, -sin yaw).
  const x = frame.x + right * c - forward * s;
  const z = frame.z - right * s - forward * c;
  return [x + 0, z + 0];
}

/**
 * A smooth route through the waypoints, as a dense polyline: corners are rounded by Chaikin corner cutting, which
 * stays inside the waypoints' hull (no overshoot onto the grass) and leaves straight stretches straight. The ends are
 * kept, so the ride opens exactly on the first waypoint. Two waypoints stay one straight line.
 */
export function smoothRoute(waypoints: readonly Ground[], iterations = 6): Ground[] {
  if (waypoints.length < 2) throw new RangeError("a route needs at least two waypoints");
  let points: Ground[] = waypoints.map(([x, z]) => [x, z]);
  for (let pass = 0; pass < iterations && points.length > 2; pass += 1) {
    const next: Ground[] = [points[0]];
    for (let i = 0; i < points.length - 1; i += 1) {
      const [a, b] = [points[i], points[i + 1]];
      if (i > 0) next.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]]);
      if (i < points.length - 2) next.push([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
    }
    next.push(points.at(-1)!);
    points = next;
  }
  return points;
}

export function pathLength(waypoints: readonly Ground[]): number {
  const route = smoothRoute(waypoints);
  let total = 0;
  for (let i = 1; i < route.length; i += 1) total += dist(route[i - 1], route[i]);
  return total;
}

export interface PathOptions {
  /** Floor points in Atlas world [x, z], in riding order. */
  waypoints: readonly Ground[];
  /** Scene units per second. */
  speed: number;
  seconds: number;
  intrinsics: Intrinsics;
  fps?: number;
  /** Above the local ground. */
  eyeHeight?: number;
  /**
   * Where the ground under the route is. Atlas levels the world with the floor at y = 0, but in an open landscape
   * that plane can sit well below the grass at the camera's feet; the ride script measures it from the depth.
   */
  groundY?: number;
  lookAhead?: number;
  /** Held for the whole ride; usually the posed camera's tilt. */
  pitch?: number;
}

export function buildCameraPath(options: PathOptions): AtlasCamera[] {
  const { speed, seconds, intrinsics, fps = FPS, eyeHeight = DEFAULT_EYE_HEIGHT } = options;
  const { lookAhead = DEFAULT_LOOK_AHEAD, pitch = 0, groundY = 0 } = options;
  if (!(speed > 0)) throw new RangeError("speed must be above zero");
  if (options.waypoints.length < 2) throw new RangeError("a path needs at least two waypoints");
  const count = frameCount(seconds, fps);
  const route = smoothRoute(options.waypoints);
  const cumulative = [0];
  for (let i = 1; i < route.length; i += 1) cumulative.push(cumulative[i - 1] + dist(route[i - 1], route[i]));
  const total = cumulative.at(-1)!;
  const needed = (speed * (count - 1)) / fps;
  if (total + 1e-9 < needed) {
    throw new RangeError(`the route is ${total.toFixed(2)} long, shorter than the ${needed.toFixed(2)} the clip rides`);
  }

  const at = (s: number): Ground => {
    if (s >= total) {
      const [a, b] = [route.at(-2)!, route.at(-1)!];
      const d = dist(a, b);
      return [b[0] + ((b[0] - a[0]) / d) * (s - total), b[1] + ((b[1] - a[1]) / d) * (s - total)];
    }
    let lo = 0;
    let hi = cumulative.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid] <= s) lo = mid;
      else hi = mid;
    }
    const t = (s - cumulative[lo]) / (cumulative[hi] - cumulative[lo] || 1);
    return [route[lo][0] + (route[hi][0] - route[lo][0]) * t, route[lo][1] + (route[hi][1] - route[lo][1]) * t];
  };

  const cameras: AtlasCamera[] = [];
  for (let i = 0; i < count; i += 1) {
    const s = (speed * i) / fps;
    const [x, z] = at(s);
    const [tx, tz] = at(s + lookAhead);
    const yaw = Math.atan2(-(tx - x), -(tz - z));
    cameras.push({
      extrinsics: { position: [x, groundY + eyeHeight, z], quaternion: quaternionFromYawPitch(yaw, pitch), coordinateSystem: "rub" },
      intrinsics: { ...intrinsics },
    });
  }
  return cameras;
}

function dist(a: Ground, b: Ground): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}
