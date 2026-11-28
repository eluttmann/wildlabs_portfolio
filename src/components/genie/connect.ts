/**
 * Opens the live Genie connection in the browser with the single-use token from POST /api/genie/session. The SDK is
 * loaded on Start, so the page itself stays light. Tests and the eval's dry run swap in `window.__genieTestConnect`,
 * which keeps e2e runs free of spend.
 */
import type { RideSession } from "@/living-world/ride-client";

export interface LiveServerEvent {
  event_type?: string;
  [key: string]: unknown;
}

export interface LiveConnection extends RideSession {
  receive(): AsyncIterable<LiveServerEvent>;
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
  const { GoogleGenAI } = await import("@google/genai");
  const ai = new GoogleGenAI({ apiKey: token, apiVersion: API_VERSION });
  const session = await ai.interactions.connect(
    interactionId,
    { transport: "webrtc", api_version: API_VERSION },
    { timeout_ms: 30_000 },
  );
  session.transport.setVideoElement(video);
  return session as unknown as LiveConnection;
};
