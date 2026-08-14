import { Router } from "express";
import { asyncHandler } from "../utils/errors.js";
import { runAgent, LlmConfigurationError, LlmProviderError } from "../services/agent/index.js";
import type { ChatMessage } from "shared";
import { AssistantState } from "shared";

export const chatRouter = Router();

const MAX_MESSAGE_LENGTH = 8000;

function isChatMessage(value: unknown): value is ChatMessage {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    (v.role === "user" || v.role === "assistant" || v.role === "system") &&
    typeof v.content === "string"
  );
}

function parseHistory(raw: unknown): ChatMessage[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    throw new Error("history must be an array of messages");
  }
  if (!raw.every(isChatMessage)) {
    throw new Error("history contains an invalid message");
  }
  return raw as ChatMessage[];
}

function parseChatRequest(body: unknown): { message: string; history: ChatMessage[] } {
  if (typeof body !== "object" || body === null) {
    throw new Error("Request body must be a JSON object");
  }
  const b = body as Record<string, unknown>;

  if (typeof b.message === "undefined") {
    throw new Error("message is required");
  }
  if (typeof b.message !== "string") {
    throw new Error("message must be a string");
  }
  if (b.message.trim().length === 0) {
    throw new Error("message must not be empty");
  }
  if (b.message.length > MAX_MESSAGE_LENGTH) {
    throw new Error(`message exceeds maximum length of ${MAX_MESSAGE_LENGTH} characters`);
  }

  const history = parseHistory(b.history);
  return { message: b.message, history };
}

chatRouter.post(
  "/chat",
  asyncHandler(async (req, res) => {
    let parsed: { message: string; history: ChatMessage[] };
    try {
      parsed = parseChatRequest(req.body);
    } catch (err) {
      res.status(400).json({
        status: "error",
        message: err instanceof Error ? err.message : "Invalid request",
        state: AssistantState.Error,
      });
      return;
    }

    try {
      const result = await runAgent(parsed.message, parsed.history);
      res.json(result);
    } catch (err) {
      if (err instanceof LlmConfigurationError) {
        console.error("[nexa][chat] Configuration error:", err.message);
        res.status(503).json({
          status: "error",
          message: "NEXA's AI service is not configured yet.",
          state: AssistantState.Error,
        });
        return;
      }
      if (err instanceof LlmProviderError) {
        res.status(502).json({
          status: "error",
          message: err.message,
          state: AssistantState.Error,
        });
        return;
      }
      throw err;
    }
  }),
);
