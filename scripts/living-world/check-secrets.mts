// G-2 check: no server key in the client bundle, in git, or in run logs. Prints file counts and paths, never values.
//
//   pnpm build && node scripts/living-world/with-env.mjs node scripts/living-world/check-secrets.mts
//
// Looks for the values of the server-only keys (not their names: the SDK's own docs strings mention GEMINI_API_KEY)
// in .next/static (everything the browser can download), every file git tracks, and
// ~/build/wildlabs-assets/living-world/runs. Exits 1 if any value is found.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const KEYS = ["GEMINI_API_KEY", "WORLD_LABS_API_KEY", "WORLD_LABS_ATLAS_API_KEY"];
const secrets = KEYS.map((name) => ({ name, value: process.env[name] })).filter(
  (s): s is { name: string; value: string } => typeof s.value === "string" && s.value.length >= 12,
);
if (!secrets.some((s) => s.name === "GEMINI_API_KEY")) {
  console.error("check-secrets: GEMINI_API_KEY not loaded; run through node scripts/living-world/with-env.mjs");
  process.exit(1);
}

function* walk(dir: string): Generator<string> {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}

const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" })
  .split("\0")
  .filter(Boolean)
  .map((f) => path.join(ROOT, f));
const places: Record<string, string[]> = {
  "client bundle (.next/static)": [...walk(path.join(ROOT, ".next", "static"))],
  "git-tracked files": tracked,
  "run logs": [...walk(path.join(homedir(), "build", "wildlabs-assets", "living-world", "runs"))],
};
if (!places["client bundle (.next/static)"].length) {
  console.error("check-secrets: no .next/static; run pnpm build first");
  process.exit(1);
}

let leaks = 0;
for (const [place, files] of Object.entries(places)) {
  let hits = 0;
  for (const file of files) {
    if (!existsSync(file) || statSync(file).size > 50_000_000) continue;
    const text = readFileSync(file).toString("latin1");
    for (const s of secrets) {
      if (text.includes(s.value)) {
        hits += 1;
        console.log(`  LEAK ${s.name} in ${path.relative(ROOT, file)}`);
      }
    }
  }
  leaks += hits;
  console.log(`${place}: ${files.length} files scanned, ${hits} key values found`);
}
process.exit(leaks ? 1 : 0);
