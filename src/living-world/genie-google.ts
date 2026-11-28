/**
 * The real GenieServer over @google/genai (Genie 4, v1beta live interactions). Server only: it reads GEMINI_API_KEY,
 * which must never reach the browser; the browser gets a single-use auth token instead.
 */
import { GoogleGenAI } from "@google/genai";
import type { GenieServer } from "./genie-session.ts";

export const GENIE_MODEL = "genie-4";
const API_VERSION = "v1beta";

export function googleGenie(apiKey = process.env.GEMINI_API_KEY): GenieServer {
  if (!apiKey) throw new Error("Genie is not configured");
  const ai = new GoogleGenAI({ apiKey, apiVersion: API_VERSION });
  return {
    async createInteraction() {
      // Genie interactions take no input at create; the world is set up by the client's world_setup event.
      const interaction = await ai.interactions.create({ model: GENIE_MODEL, api_version: API_VERSION } as Parameters<
        typeof ai.interactions.create
      >[0]);
      if (!("id" in interaction) || typeof interaction.id !== "string") throw new Error("No interaction id");
      return interaction.id;
    },
    async mintToken(interactionId, expireTime) {
      const { auth_token } = await ai.interactions.authTokens.create(interactionId, {
        api_version: API_VERSION,
        expire_time: expireTime.toISOString(),
      });
      if (!auth_token) throw new Error("No auth token");
      return auth_token;
    },
    async endInteraction(interactionId) {
      await ai.interactions.cancel(interactionId, { api_version: API_VERSION });
    },
  };
}
