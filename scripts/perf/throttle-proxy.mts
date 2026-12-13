/**
 * A throttled front door for local loading benchmarks: everything the browser fetches (the page, its scripts, and the
 * world's splats and backdrop under /__assets/<world>/<file>) shares one bandwidth budget and pays a fixed latency per
 * request, like Chrome's "Fast 4G" profile. Throttling here, not in DevTools, also covers fetches Spark makes from its
 * web workers, which DevTools network emulation may not reach.
 *
 * Used by load-bench.mts. Run alone to browse a throttled build by hand:
 *   node scripts/perf/throttle-proxy.mts --upstream http://127.0.0.1:3410 --port 3411
 */
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import { homedir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

/** Chrome DevTools' "Fast 4G" preset: 9 Mbit/s down at 90% efficiency, 60 ms RTT × 2.75. */
export const FAST_4G = { bytesPerSec: (9_000_000 / 8) * 0.9, latencyMs: 165 };

const CHUNK = 16 * 1024;
const TYPES: Record<string, string> = {
  ".spz": "application/octet-stream",
  ".rad": "application/octet-stream",
  ".radc": "application/octet-stream",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".png": "image/png",
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One shared pipe: each chunk reserves its slot in send order, so parallel downloads split the bandwidth. */
class Pipe {
  private free = 0;
  private bytesPerSec: number;
  constructor(bytesPerSec: number) {
    this.bytesPerSec = bytesPerSec;
  }
  async take(bytes: number) {
    const now = performance.now();
    const start = Math.max(now, this.free);
    this.free = start + (bytes / this.bytesPerSec) * 1000;
    const wait = this.free - now;
    if (wait > 1) await sleep(wait);
  }
}

async function send(res: http.ServerResponse, pipe: Pipe, source: AsyncIterable<Buffer>) {
  for await (const chunk of source) {
    for (let i = 0; i < chunk.length; i += CHUNK) {
      const part = chunk.subarray(i, i + CHUNK);
      await pipe.take(part.length);
      if (res.destroyed) return;
      if (!res.write(part)) await new Promise((r) => res.once("drain", r));
    }
  }
  res.end();
}

export interface ProxyOptions {
  port: number;
  upstream: string;
  assetsDir?: string;
  bytesPerSec?: number;
  latencyMs?: number;
}

export function startProxy({
  port,
  upstream,
  assetsDir = path.join(homedir(), "build/wildlabs-assets/worlds"),
  bytesPerSec = FAST_4G.bytesPerSec,
  latencyMs = FAST_4G.latencyMs,
}: ProxyOptions): Promise<http.Server> {
  const pipe = new Pipe(bytesPerSec);
  const up = new URL(upstream);
  const root = path.resolve(assetsDir);

  const server = http.createServer(async (req, res) => {
    await sleep(latencyMs);
    const url = new URL(req.url ?? "/", "http://local");

    if (url.pathname.startsWith("/__assets/")) {
      const file = path.resolve(root, decodeURIComponent(url.pathname.slice("/__assets/".length)));
      if (!file.startsWith(root + path.sep)) return void res.writeHead(403).end();
      const info = await stat(file).catch(() => null);
      if (!info?.isFile()) return void res.writeHead(404).end();
      const headers: http.OutgoingHttpHeaders = {
        "content-type": TYPES[path.extname(file)] ?? "application/octet-stream",
        "cache-control": "no-store",
        "accept-ranges": "bytes",
        "access-control-allow-origin": "*",
      };
      // A single byte range, for streamed formats that read part of a file.
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
      if (range) {
        const start = range[1] ? Number(range[1]) : info.size - Number(range[2]);
        const end = range[1] && range[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
        res.writeHead(206, { ...headers, "content-length": end - start + 1, "content-range": `bytes ${start}-${end}/${info.size}` });
        return void send(res, pipe, createReadStream(file, { start, end }));
      }
      res.writeHead(200, { ...headers, "content-length": info.size });
      return void send(res, pipe, createReadStream(file));
    }

    const upReq = http.request(
      { host: up.hostname, port: up.port, method: req.method, path: req.url, headers: { ...req.headers, host: up.host } },
      (upRes) => {
        res.writeHead(upRes.statusCode ?? 502, upRes.headers);
        void send(res, pipe, upRes);
      },
    );
    upReq.on("error", () => res.writeHead(502).end());
    req.pipe(upReq);
  });

  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { values } = parseArgs({
    options: {
      port: { type: "string", default: "3411" },
      upstream: { type: "string", default: "http://127.0.0.1:3410" },
      assets: { type: "string" },
    },
  });
  await startProxy({ port: Number(values.port), upstream: values.upstream, assetsDir: values.assets });
  console.log(`Throttled (Fast 4G) at http://127.0.0.1:${values.port}/?assets=local → ${values.upstream}`);
}
