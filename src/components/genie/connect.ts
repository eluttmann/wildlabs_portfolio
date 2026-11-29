/**
 * Opens the live Genie connection in the browser with the single-use token from POST /api/genie/session. The SDK is
 * loaded on Start, so the page itself stays light. Tests and the eval's dry run swap in `window.__genieTestConnect`,
 * which keeps e2e runs free of spend.
 */
import type { RideSession } from "@/living-world/ride-client";
import { summariseRideStats, type RideStats } from "@/living-world/rtc-stats";

export interface LiveServerEvent {
  event_type?: string;
  [key: string]: unknown;
}

export interface LiveConnection extends RideSession {
  receive(): AsyncIterable<LiveServerEvent>;
  /** Responsiveness numbers from the browser's WebRTC stats; absent on test connections. */
  stats?(): Promise<RideStats>;
}

/** Receiver fields that aren't in every TypeScript DOM lib yet; both are hints the browser may ignore. */
type LowLatencyReceiver = RTCRtpReceiver & { jitterBufferTarget?: number | null; playoutDelayHint?: number };

/**
 * Steering feels sluggish when the browser buffers live frames to smooth the video, as it does for calls. Ask every
 * incoming track to show frames as soon as they arrive.
 */
function showFramesImmediately(peer: RTCPeerConnection): void {
  peer.addEventListener("track", (event) => {
    const receiver = event.receiver as LowLatencyReceiver;
    receiver.jitterBufferTarget = 0;
    if ("playoutDelayHint" in receiver) receiver.playoutDelayHint = 0;
  });
}

export interface ConnectArgs {
  token: string;
  interactionId: string;
  video: HTMLVideoElement;
}

export type GenieConnect = (args: ConnectArgs) => Promise<LiveConnection>;

declare global {
  interface Window {
    __genieTestConnect?: GenieConnect;
  }
}

const API_VERSION = "v1beta";

export const connectGenie: GenieConnect = async ({ token, interactionId, video }) => {
  if (window.__genieTestConnect) return window.__genieTestConnect({ token, interactionId, video });
  const { GoogleGenAI, InteractionWebRTCTransport } = await import("@google/genai");
  const ai = new GoogleGenAI({ apiKey: token, apiVersion: API_VERSION });
  let peer: RTCPeerConnection | null = null;
  const transport = new InteractionWebRTCTransport({
    onPeerConnection: (created) => {
      peer = created as unknown as RTCPeerConnection;
      showFramesImmediately(peer);
    },
  });
  const session = await ai.interactions.connect(
    interactionId,
    { transport, api_version: API_VERSION },
    { timeout_ms: 30_000 },
  );
  transport.setVideoElement(video);
  const connection = session as unknown as LiveConnection;
  connection.stats = async () => {
    const report = peer ? await peer.getStats() : null;
    return summariseRideStats(report ? (report.values() as Iterable<Record<string, unknown>>) : []);
  };
  return connection;
};
