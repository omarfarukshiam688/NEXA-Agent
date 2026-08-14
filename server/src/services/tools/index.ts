import { toolRegistry } from "./registry.js";
import { getSystemInfoTool } from "./implementations/systemInfo.js";
import { getCurrentTimeTool } from "./implementations/currentTime.js";
import { listDirectoryTool } from "./implementations/listDirectory.js";
import { readTextFileTool } from "./implementations/readTextFile.js";

/**
 * Register all built-in NEXA tools. Called once at server startup.
 *
 * Only explicitly registered tools can run — Gemini cannot invoke arbitrary
 * Node APIs. Future modules add more tools here (e.g. email, file writes)
 * behind their own permission tiers.
 */
export function registerBuiltinTools(): void {
  toolRegistry.register(getSystemInfoTool);
  toolRegistry.register(getCurrentTimeTool);
  toolRegistry.register(listDirectoryTool);
  toolRegistry.register(readTextFileTool);
}

export { toolRegistry } from "./registry.js";
export type { Tool, RegisteredTool } from "./registry.js";
export {
  ToolError,
  UnknownToolError,
  ToolArgumentError,
  ToolPermissionError,
  ToolConfigurationError,
  toToolResult,
} from "./errors.js";
export { logToolExecution } from "./audit.js";
