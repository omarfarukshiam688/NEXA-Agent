import { GoogleGenAI } from "@google/genai";
import type { Content, GenerateContentConfig, Part } from "@google/genai";
import type { ChatMessage, ToolDefinition } from "shared";
import { config } from "../../config/index.js";
import type { LlmResult } from "./index.js";
import { LlmConfigurationError, LlmProviderError } from "./index.js";

export { LlmConfigurationError, LlmProviderError };

/** Maximum tool-execution round trips within a single request. */
const MAX_TOOL_ROUNDS = 4;

interface ToolRoundResult {
  finalText: string;
  usedTools: { name: string; activityLabel: string; success: boolean }[];
}

/**
 * Run a chat turn with Gemini that may involve one or more tool calls.
 *
 * Flow:
 *   1. Send conversation + tool declarations.
 *   2. If Gemini requests a tool, the caller executes it (via `executor`)
 *      and we feed the structured result back to Gemini.
 *   3. Repeat until Gemini produces a final text answer (or we hit the round
 *      limit). The normal chat flow is preserved when no tool is requested.
 *
 * Gemini only sees the tool *definitions* (name/description/schema) and the
 * *structured results* — never internal Node APIs, paths, or secrets.
 */
export async function chatWithTools(
  messages: ChatMessage[],
  toolDefs: ToolDefinition[],
  executor: (
    name: string,
    args: Record<string, unknown>,
  ) => Promise<{ name: string; activityLabel: string; success: boolean; result: unknown }>,
  options?: { model?: string },
): Promise<LlmResult & { toolUsage: ToolRoundResult["usedTools"] }> {
  const model = options?.model || config.gemini.model;

  const systemParts = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content);
  const conversation = messages.filter((m) => m.role !== "system");

  const contents: Content[] = conversation.map((m) => ({
    role: m.role === "assistant" ? ("model" as const) : ("user" as const),
    parts: [{ text: m.content }],
  }));

  const functionDeclarations = toolDefs.map((t) => ({
    name: t.name,
    description: t.description,
    parameters: t.inputSchema,
  }));

  const config_: GenerateContentConfig = {
    temperature: 0.7,
    tools: [{ functionDeclarations: functionDeclarations as unknown as never[] }],
  };
  if (systemParts.length > 0) {
    config_.systemInstruction = { parts: [{ text: systemParts.join("\n\n") }] };
  }

  const ai = getClient();

  const usedTools: ToolRoundResult["usedTools"] = [];

  // Iterate tool rounds. On each pass we append any function calls/responses to
  // `contents` so Gemini has the full context.
  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    let response;
    try {
      response = await ai.models.generateContent({
        model,
        contents,
        config: config_,
      });
    } catch (err) {
      throw sanitizeAndWrap(err);
    }

    const functionCalls = response.functionCalls ?? [];

    // No tool call -> Gemini produced a final answer.
    if (functionCalls.length === 0) {
      const text = response.text;
      if (typeof text !== "string" || text.length === 0) {
        throw new LlmProviderError(
          "The AI provider returned an unexpected response.",
        );
      }
      return {
        content: text.trim(),
        model: response.modelVersion || model,
        toolUsage: usedTools,
      };
    }

    // Execute each requested function and feed results back.
    const responseParts: Part[] = [];
    for (const call of functionCalls) {
      const name = call.name ?? "";
      const args = (call.args ?? {}) as Record<string, unknown>;
      const executed = await executor(name, args);
      usedTools.push({
        name: executed.name,
        activityLabel: executed.activityLabel,
        success: executed.success,
      });
      responseParts.push({
        functionResponse: {
          name: executed.name,
          response: { result: executed.result },
        },
      } as Part);
    }

    // Append the model's tool-call turn, then our function-response turn.
    contents.push({ role: "model", parts: functionCalls.map((c) => ({ functionCall: c })) });
    contents.push({ role: "user", parts: responseParts });
  }

  throw new LlmProviderError(
    "NEXA exceeded the maximum number of tool steps for this request.",
  );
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

function sanitizeAndWrap(err: unknown): never {
  const detail = err instanceof Error ? err.stack || err.message : String(err);
  console.error("[nexa][llm] Gemini tool request failed:", detail);
  throw new LlmProviderError(
    "The AI provider request failed. Please try again later.",
  );
}
