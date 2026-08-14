/**
 * NEXA assistant runtime states.
 * Reused by both the frontend (UI) and backend (agent) to communicate
 * the current assistant state through a single shared contract.
 */
export enum AssistantState {
  Idle = "idle",
  Listening = "listening",
  Thinking = "thinking",
  Executing = "executing",
  WaitingConfirmation = "waiting-confirmation",
  Speaking = "speaking",
  Error = "error",
}

export type AssistantStateValue = `${AssistantState}`;

/**
 * Response shape for GET /api/health
 */
export interface HealthResponse {
  status: "ok" | "error";
  service: string;
  timestamp: string;
}

/**
 * Response shape for GET /api/status
 */
export interface StatusResponse {
  service: string;
  running: boolean;
  state: AssistantStateValue;
  module: string;
  timestamp: string;
}

export const NEXA_SERVICE_NAME = "nexa-server";
export const CURRENT_MODULE = "Module 4 — Tool System & Local Computer Integration";

/**
 * Live voice subsystem status reported by the browser-based voice layer.
 * Used by the UI to reflect the current speech-to-text / text-to-speech phase.
 */
export type VoiceStatus =
  | "idle"
  | "unsupported"
  | "listening"
  | "speaking";

/**
 * A single message in a conversation. Role-based, mirroring typical
 * chat/LLM contracts. Conversation context exists only for the current
 * request/response flow — there is no persistent memory yet (future module).
 */
export type MessageRole = "user" | "assistant" | "system";

export interface ChatMessage {
  role: MessageRole;
  content: string;
}

/**
 * Request body for POST /api/chat.
 * The client may send prior history so the model has context.
 */
export interface ChatRequest {
  message: string;
  history?: ChatMessage[];
}

/**
 * Response body for POST /api/chat.
 * Kept intentionally simple; `state` reflects the assistant lifecycle state.
 */
export interface ChatResponse {
  message: string;
  state: AssistantStateValue;
  model?: string;
  /** Present when NEXA executed local tools to answer the request. */
  toolActivity?: ToolActivity[];
}

/**
 * Permission tiers for tools.
 *
 * - READ_ONLY: safe, returns non-sensitive data, never mutates anything.
 * - SAFE_ACTION: performs a benign local action (e.g. creating a file in the
 *   workspace) that is judged safe and requires no user confirmation.
 * - CONFIRM_REQUIRED: a potentially impactful action that must be approved by
 *   the user before execution (e.g. sending an email, deleting a file).
 * - SENSITIVE: high-risk actions that require elevated handling/confirmation.
 */
export enum ToolPermission {
  ReadOnly = "read-only",
  SafeAction = "safe-action",
  ConfirmRequired = "confirm-required",
  Sensitive = "sensitive",
}

/**
 * Structured outcome of a single tool execution.
 *
 * Never includes stack traces or internal filesystem paths. `error` carries a
 * stable machine code plus a human-readable message safe to surface to clients.
 */
export interface ToolResult {
  success: boolean;
  tool: string;
  data?: unknown;
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Lightweight, client-safe description of a tool NEXA used during a request.
 * Used to render a brief activity indicator in the UI ("Reading workspace
 * files…"). Does not expose raw JSON or internal details.
 */
export interface ToolActivity {
  tool: string;
  label: string;
  success: boolean;
}

/** Pending action awaiting user confirmation (infrastructure for future tools). */
export interface PendingConfirmation {
  tool: string;
  /** Short human-readable description of what NEXA wants to do. */
  description: string;
  /** Opaque id used to correlate the confirm/cancel UI with the agent. */
  requestId: string;
}

/**
 * A tool definition exposed to both the server (execution) and, in a
 * redacted form, to the LLM (function declaration).
 */
export interface ToolDefinition {
  name: string;
  description: string;
  /** JSON Schema object describing the tool's input (OpenAPI-style). */
  inputSchema: Record<string, unknown>;
  permission: `${ToolPermission}`;
  requiresConfirmation: boolean;
  /** Short label shown in the UI while the tool runs. */
  activityLabel: string;
}
