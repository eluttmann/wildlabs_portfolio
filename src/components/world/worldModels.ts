/**
 * The companies whose world models can render a world's background. A world names one in `renderedBy`
 * (worlds.ts), and the 3D home shows it in its bottom-right corner: a quiet, model-used tag that says how the place
 * was made, the way an AI product shows which model ran.
 *
 * Logos are white on a transparent background (`public/brands/<id>.webp`), cropped tight, so any of them drops into
 * the same slot. A provider without a logo yet shows its name instead.
 */
export type WorldModelProviderId = "world-labs" | "google-deepmind" | "odyssey";

export interface WorldModelProvider {
  name: string;
  /** Pixel size of the file, for its aspect ratio; the credit sets the height. */
  logo?: { src: string; width: number; height: number };
}

export const worldModelProviders: Record<WorldModelProviderId, WorldModelProvider> = {
  // Marble today; Atlas once Marble closes (Jan 8, 2027).
  "world-labs": { name: "World Labs", logo: { src: "/brands/world-labs.webp", width: 330, height: 72 } },
  // Genie 4, for the live, drivable meadow (docs/living-world/spec.md).
  "google-deepmind": { name: "Google DeepMind" },
  // Live "dream" moments (docs/PLAN.md, M3).
  odyssey: { name: "Odyssey" },
};
