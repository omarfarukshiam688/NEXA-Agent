import type { ToolResult, ToolPermission, ToolDefinition } from "shared";
import {
  UnknownToolError,
  ToolPermissionError,
  toToolResult,
} from "./errors.js";

/**
 * A single, explicitly registered capability that NEXA can perform.
 *
 * Every tool declares the shape of its input via `inputSchema` (JSON Schema),
 * the permission tier it operates under, and whether it requires explicit user
 * confirmation. The actual execution is fully encapsulated by `execute`, which
 * is the ONLY place a tool may touch the local system/OS — and only through the
 * Node APIs each tool implements. Gemini can never call Node directly.
 */
export interface Tool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  permission: `${ToolPermission}`;
  requiresConfirmation: boolean;
  /** Short UI label shown while the tool runs. */
  activityLabel: string;
  /**
   * Execute the tool with already-validated (but still untrusted) arguments.
   * Must throw a {@link ToolError} subclass to report a controlled failure.
   */
  execute(args: Record<string, unknown>): Promise<ToolResult>;
}

/** A read-only view of a tool suitable for introspection / LLM declaration. */
export interface RegisteredTool {
  definition: ToolDefinition;
  tool: Tool;
}

export class ToolRegistry {
  private readonly tools = new Map<string, Tool>();

  register(tool: Tool): void {
    if (this.tools.has(tool.name)) {
      // Idempotent: ignore duplicate registration (e.g. hot-reload / re-eval).
      return;
    }
    this.tools.set(tool.name, tool);
  }

  get(name: string): Tool | undefined {
    return this.tools.get(name);
  }

  list(): Tool[] {
    return [...this.tools.values()];
  }

  /**
   * Execute a tool by name after validating it exists and checking its
   * permission tier. Confirmation-gated tools are rejected here until the
   * confirmation subsystem is wired (Module 5+); the architecture already
   * supports returning a `WaitingConfirmation` state.
   */
  async execute(name: string, args: Record<string, unknown>): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      throw new UnknownToolError(name);
    }

    if (tool.requiresConfirmation) {
      throw new ToolPermissionError(
        `Tool "${name}" requires user confirmation and cannot run unattended.`,
      );
    }

    try {
      return await tool.execute(args);
    } catch (err) {
      if (
        err instanceof UnknownToolError ||
        err instanceof ToolPermissionError
      ) {
        throw err;
      }
      return toToolResult(name, err);
    }
  }

  /** Redacted definition list — safe to expose to the LLM as declarations. */
  definitions(): ToolDefinition[] {
    return this.list().map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
      permission: t.permission,
      requiresConfirmation: t.requiresConfirmation,
    })) as ToolDefinition[];
  }
}

/** Shared singleton registry used by the agent and LLM layers. */
export const toolRegistry = new ToolRegistry();
