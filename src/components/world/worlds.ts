import type { Vec3 } from "@/lab/layouts";
import type { WorldModelProviderId } from "./worldModels";

/** Splat resolutions World Labs returns for every Marble world. */
export type SplatRes = "100k" | "150k" | "500k" | "full_res";

export interface SplatWorld {
  /** Also the folder under ~/build/wildlabs-assets/worlds/ that development serves the splats from (see
   * app/spikes/splats); deployments load the World Labs CDN files below. */
  id: string;
  label: string;
  /** Name in a spike's world switcher. */
  short: string;
  /** World Labs world id, for the log and re-exports. */
  worldId: string;
  /**
   * World Labs asset CDN (public, CORS-enabled). In development the same files are served from
   * ~/build/wildlabs-assets/worlds/<id>/<res>.spz instead; see app/spikes/splats.
   */
  spz: Partial<Record<SplatRes, string>>;
  /** From assets.splats.semantics_metadata: raw Marble units → metres, ground at y = 0. */
  metricScale: number;
  groundOffset: number;
  /** Viewer position and look target in metres (y up, ground at 0). */
  camera: { position: Vec3; target: Vec3 };
  /** The arrival heading, in degrees turned left of −z (the photo's centre). Defaults to 0. */
  heading?: number;
  /** The arrival gaze, in degrees up (positive) or down. Defaults to 1° up. */
  pitch?: number;
  /** The project cards, placed in the world in metres (card centres; each card turns to face the visitor). */
  cards: { slug: string; position: Vec3 }[];
  /** How far the visitor may walk from the capture point, in metres; splats smear beyond it. Defaults to 7. */
  walkRadius?: number;
  /**
   * A sharp 2:1 panorama drawn at infinity behind the splats: a full URL (Vercel Blob, store `wildlabs-worlds`;
   * upload with scripts/render/blob-put.mts) or a file name in the world's local asset folder (development only).
   */
  backdrop?: string;
  /**
   * A still of the arrival view (cards and interface hidden), 3:1 at the scene's field of view, shown from the first
   * HTML byte until the live world is drawn (WorldPoster.tsx). `placeholder` is a tiny blurred version, inline.
   */
  poster?: { src: string; placeholder: string };
  /** The backdrop's file name in the world's local asset folder, for local loading benchmarks (`?assets=local`). */
  localBackdrop?: string;
  /** Whose world model rendered it, credited in the corner of the 3D home (worldModels.ts). */
  renderedBy?: WorldModelProviderId;
}

/**
 * A point around the capture point: `bearing` degrees left (positive) or right of `heading`, `distance` metres out on
 * the ground plane, `height` metres up. Cards placed by bearing keep their composition in the arrival frame when the
 * heading moves.
 */
function around(heading: number, bearing: number, distance: number, height: number): Vec3 {
  const a = ((heading + bearing) * Math.PI) / 180;
  return [-Math.sin(a) * distance, height, -Math.cos(a) * distance];
}

/*
 * The meadow's arrival faces El Capitan (Dec 6, Eric). Forward (−z) is the photo's centre and El Capitan stands about
 * 55° to its left; turned 35° left, the wall fills the left third and the valley opens to the right, with the gaze 2°
 * up so El Capitan's summit and open sky sit in the frame (3° down showed too little sky, Dec 6). A 60° vertical field
 * of view spans about 42° either side on a 16-inch MacBook Pro screen.
 */
const MEADOW_HEADING = 35;

/*
 * Cards by bearing from the arrival heading (positive is left), by prominence rather than region (Dec 6, Eric). The
 * arrival frame holds the six lead products, left to right: DBC App low at the foot of El Capitan, Marble, World Lens in
 * front of Marble (Dec 6, Eric), Pillar nearest, Ombi, LangGraph Studio. World Lens and Ombi stay inside the cards' 30°
 * play cone so their videos run on arrival. AutoResearcher is off to the right; the earlier VR work (Immersive
 * Workspaces, VR Design Reviews) is behind the visitor, found by turning around. Millennial Entertainment is left off the
 * home (Nov 8, Eric).
 */
const meadowCards: SplatWorld["cards"] = [
  { slug: "dbc-app", position: around(MEADOW_HEADING, 31, 7.4, 1.15) },
  { slug: "marble", position: around(MEADOW_HEADING, 18, 7.8, 1.35) },
  { slug: "world-lens", position: around(MEADOW_HEADING, 6, 6, 1.3) },
  { slug: "pillar", position: around(MEADOW_HEADING, -9, 4.6, 1.25) },
  { slug: "ombi", position: around(MEADOW_HEADING, -22, 7.2, 1.3) },
  { slug: "langgraph-studio", position: around(MEADOW_HEADING, -32, 8, 1.3) },
  { slug: "autoresearcher", position: around(MEADOW_HEADING, -75, 6.4, 1.3) },
  { slug: "immersive-workspaces", position: around(MEADOW_HEADING, 162, 6.5, 1.3) },
  { slug: "vr-design-reviews", position: around(MEADOW_HEADING, -162, 6.5, 1.3) },
];

/*
 * Bike-ride stop 1, El Capitan Meadow (chosen Oct 30): Eric's IMG_9486 at its true width in an 8K panorama
 * (scripts/render/pano_composite.py), near field cleaned (scripts/render/pano_faces.py: open sky overhead, trees
 * pushed back behind the viewer, no shadow underfoot), generated with marble-1.1-plus. Earlier drafts, options and
 * the uncleaned photo plus are archived in ~/build/wildlabs-assets/archive/worlds/; their world ids and verdicts are
 * in docs/renders/LOG.md.
 */
export const yosemitePhotoPlusV2: SplatWorld = {
  id: "yosemite-photo-plus-v2",
  label: "Yosemite, El Capitan Meadow",
  short: "Photo plus v2",
  worldId: "6a49de28-79ab-48e9-a445-c54bbe9c86f7",
  spz: {
    "100k": "https://cdn.marble.worldlabs.ai/6a49de28-79ab-48e9-a445-c54bbe9c86f7/05894ab0-ec0d-419b-9d37-4481d1414dbc_dust_100k.spz",
    "150k": "https://cdn.marble.worldlabs.ai/6a49de28-79ab-48e9-a445-c54bbe9c86f7/527ac474-62f7-47f4-9be2-35f01e3a1d70_ceramic_150k.spz",
    "500k": "https://cdn.marble.worldlabs.ai/6a49de28-79ab-48e9-a445-c54bbe9c86f7/4394016f-3bb7-423b-9d40-f4a569a1605b_ceramic_500k.spz",
    full_res: "https://cdn.marble.worldlabs.ai/6a49de28-79ab-48e9-a445-c54bbe9c86f7/9c7bbae0-a5e4-41ef-9709-06ca74443b33_ceramic.spz",
  },
  metricScale: 1.7705405950546265,
  groundOffset: 1.1282386779785156,
  camera: { position: [0, 1.6, 0], target: [0, 1.2, -10] },
  heading: MEADOW_HEADING,
  pitch: 2,
  cards: meadowCards,
  renderedBy: "world-labs",
  // WebP at quality 85 (4.25 MB, was a 9.9 MB JPEG; no visible loss at 1:1): the photo waits for this file in full.
  // On throttled Fast 4G it came 5.9 s sooner (21.4 s to 15.5 s), the world pixel-identical (loading loop, Dec 13).
  backdrop:
    "https://zxnwq2jadfb7nyua.public.blob.vercel-storage.com/worlds/yosemite-meadow/backdrop-8k-14NitNtWnjtGm2Yj8mKZOLYyY8ezdi.webp",
  localBackdrop: "backdrop-8k.webp",
  // Captured from the live scene at 2400 × 800 (heading 35°, pitch 2°, 60° vertical), WebP q72, with the portals (cards)
  // in it so the projects show from the first second (Dec 14). Recapture it whenever the world, heading, pitch, field
  // of view or a front-row card changes, or the hand-over from photo to world will jump.
  poster: {
    src: "/renders/yosemite-arrival.webp",
    placeholder:
      "data:image/webp;base64,UklGRvwAAABXRUJQVlA4IPAAAABQBgCdASowABAAPslSoUunpKMhtVgIAPAZCWoAtwFBUxTBNRiqfQAFTYuan/vVzUprNjhON4J0/85ggAD+6iK6sKp5z9y6g8UCap7WY+IZJiWJwRhwnoGVdjfCFu6jjXmonEQ7VQBxybSJK8PLhl6sha2cjLPMMpdBBQYpSnMy2lVfPE1igRr3caeqIDcHja+7bW7S1KHApbOzhYEAq6ZF6iVIRLbehWSL8ELw263pNwy+rKNzilVNWmXwOnkesUWVg9/ZQw7JshHVBbhuBhWcaEhqMNW/Qp2pSNmooLpFpWqBcyXt4wBsZeCRpsROgAA=",
  },
};

/** The 3D home's world. */
export const homeWorld = yosemitePhotoPlusV2;

/** The worlds /spikes/yosemite can switch between; the current one first. */
export const yosemiteWorlds = [yosemitePhotoPlusV2];
