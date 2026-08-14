import { GoogleGenAI } from "@google/genai";
import type { GenerateContentConfig } from "@google/genai";
import type { ChatMessage } from "shared";
import { config } from "../../config/index.js";

export class LlmConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmConfigurationError";
  }
}

export class LlmProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmProviderError";
  }
}

export interface LlmResult {
  content: string;
  model: string;
}

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!config.gemini.apiKey) {
    throw new LlmConfigurationError(
      "GEMINI_API_KEY is not configured on the server.",
    );
  }
  if (!client) {
    client = new GoogleGenAI({ apiKey: config.gemini.apiKey });
  }
  return client;
}

function sanitizeError(err: unknown): void {
  // Log detailed error server-side only; never leak provider internals.
  const detail = err instanceof Error ? err.stack || err.message : String(err);
  console.error("[nexa][llm] Gemini request failed:", detail);
}

// Gemini's `contents` only accepts the roles "user" and "model". A system
// prompt must be supplied separately via `config.systemInstruction`. Our
// ChatMessage role "assistant" maps to Gemini's "model".
function toGeminiRole(role: ChatMessage["role"]): "user" | "model" {
  if (role === "assistant") return "model";
  return "user";
}

export async function sendMessages(
  messages: ChatMessage[],
  options?: { model?: string },
): Promise<LlmResult> {
  const model = options?.model || config.gemini.model;

  // Extract a single system message (if present) and keep the rest as the
  // conversation contents. Gemini rejects a "system" role inside `contents`.
  const systemParts = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content);
  const conversation = messages.filter((m) => m.role !== "system");

  const contents = conversation.map((m) => ({
    role: toGeminiRole(m.role),
    parts: [{ text: m.content }],
  }));

  const config_: GenerateContentConfig = { temperature: 0.7 };
  if (systemParts.length > 0) {
    config_.systemInstruction = { parts: [{ text: systemParts.join("\n\n") }] };
  }

  let response;
  try {
    const ai = getClient();
    response = await ai.models.generateContent({
      model,
      contents,
      config: config_,
    });
  } catch (err) {
    if (err instanceof LlmConfigurationError) {
      throw err;
    }
    sanitizeError(err);
    throw new LlmProviderError(
      "The AI provider request failed. Please try again later.",
    );
  }

  const content = response.text;
  if (typeof content !== "string" || content.length === 0) {
    console.error("[nexa][llm] Unexpected provider response shape.");
    throw new LlmProviderError(
      "The AI provider returned an unexpected response.",
    );
  }

  return { content: content.trim(), model: response.modelVersion || model };
}
