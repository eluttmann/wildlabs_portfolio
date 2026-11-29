// Run a command with the keys from the main checkout's .env.local, without printing them.
//
//   node scripts/living-world/with-env.mjs <command> [args...]
//   node scripts/living-world/with-env.mjs pnpm exec next dev -p 3101
//   node scripts/living-world/with-env.mjs node scripts/living-world/genie-eval.mts --dry-run
//
// Replaces `node --env-file=...`, which `next dev` rejects. Loads the file with process.loadEnvFile (variables already
// set win), spawns the command with that environment and exits with its code. Never echoes a value: errors name the
// file and the failure, nothing from inside it. WITH_ENV_FILE points it at another file (the unit tests use this).
import { spawn } from "node:child_process";
import { constants } from "node:os";

const ENV_FILE = process.env.WITH_ENV_FILE || "/Users/eric/build/wildlabs_portfolio/.env.local";
const [command, ...args] = process.argv.slice(2);

if (!command) {
  console.error("with-env: usage: node scripts/living-world/with-env.mjs <command> [args...]");
  process.exit(64);
}

try {
  process.loadEnvFile(ENV_FILE);
} catch (error) {
  console.error(`with-env: could not load ${ENV_FILE} (${error?.code ?? "unreadable"})`);
  process.exit(1);
}

const child = spawn(command, args, { stdio: "inherit", env: process.env });

// Pass Ctrl-C and kills on to the child, then exit the way it did.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => child.kill(signal));
}

child.once("error", (error) => {
  console.error(`with-env: could not start ${command} (${error.code ?? "error"})`);
  process.exit(127);
});

child.once("exit", (code, signal) => {
  process.exit(code ?? 128 + (signal ? (constants.signals[signal] ?? 0) : 1));
});
