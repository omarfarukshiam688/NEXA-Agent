import os from "node:os";
import type { Tool } from "../registry.js";
import type { ToolResult } from "shared";
import { ToolPermission } from "shared";

/**
 * get_system_info — safe, non-sensitive local system facts.
 *
 * Deliberately excludes: environment variables, API keys, tokens, secrets,
 * user home path contents, and anything that could leak credentials. Only
 * coarse hardware/OS metadata is returned.
 */
export const getSystemInfoTool: Tool = {
  name: "get_system_info",
  description:
    "Return non-sensitive information about the user's computer, such as the " +
    "operating system, platform, architecture, Node.js version, CPU model and " +
    "count, total memory, and currently available (free) memory. Use this when " +
    "the user asks about their hardware, RAM, OS, or system specifications. " +
    "Do NOT use it for the current time or for file access.",
  inputSchema: {
    type: "object",
    properties: {},
    additionalProperties: false,
  },
  permission: ToolPermission.ReadOnly,
  requiresConfirmation: false,
  activityLabel: "Checking system information…",

  async execute(): Promise<ToolResult> {
    const cpus = os.cpus();
    const data = {
      os: `${os.type()} ${os.release()}`,
      platform: os.platform(),
      architecture: os.arch(),
      nodeVersion: process.version,
      cpuModel: cpus.length > 0 ? cpus[0].model.trim() : "unknown",
      cpuCores: cpus.length,
      totalMemoryBytes: os.totalmem(),
      freeMemoryBytes: os.freemem(),
      totalMemoryMB: Math.round(os.totalmem() / (1024 * 1024)),
      freeMemoryMB: Math.round(os.freemem() / (1024 * 1024)),
      uptimeSeconds: Math.round(os.uptime()),
    };
    return { success: true, tool: this.name, data };
  },
};
