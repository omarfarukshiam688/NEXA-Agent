import type { ToolResult } from "shared";

/**
 * Base class for all tool-originated errors.
 *
 * Tool code must throw this (or a subclass) for failures so the executor can
 * convert them into a structured {@link ToolResult} without leaking stack
 * traces. `code` is a stable machine identifier; `message` is safe to surface.
 */
export class ToolError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "ToolError";
    this.code = code;
  }
}

/** Thrown when a requested tool name is not registered. */
export class UnknownToolError extends ToolError {
  constructor(name: string) {
    super("unknown_tool", `Tool "${name}" is not registered.`);
    this.name = "UnknownToolError";
  }
}

/** Thrown when a tool's input fails schema/validation checks. */
export class ToolArgumentError extends ToolError {
  constructor(message: string) {
    super("invalid_arguments", message);
    this.name = "ToolArgumentError";
  }
}

/** Thrown when a tool requires confirmation that has not been granted. */
export class ToolPermissionError extends ToolError {
  constructor(message: string) {
    super("permission_denied", message);
    this.name = "ToolPermissionError";
  }
}

/** Thrown when the tool's configuration (e.g. workspace dir) is missing. */
export class ToolConfigurationError extends ToolError {
  constructor(message: string) {
    super("configuration_error", message);
    this.name = "ToolConfigurationError";
  }
}

/**
 * Convert any thrown value from a tool into a safe, structured result.
 * Unknown (non-ToolError) exceptions are normalized to a generic code so that
 * implementation details never reach clients.
 */
export function toToolResult(toolName: string, err: unknown): ToolResult {
  if (err instanceof ToolError) {
    return {
      success: false,
      tool: toolName,
      error: { code: err.code, message: err.message },
    };
  }
  const message = err instanceof Error ? err.message : "Tool execution failed.";
  return {
    success: false,
    tool: toolName,
    error: { code: "execution_error", message },
  };
}
