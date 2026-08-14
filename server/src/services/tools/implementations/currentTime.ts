import type { Tool } from "../registry.js";
import type { ToolResult } from "shared";
import { ToolPermission } from "shared";

/**
 * get_current_time — local machine date/time.
 *
 * Returns the current local time of the server machine, including timezone,
 * ISO string, and human-readable components. NEXA uses this instead of
 * guessing the time.
 */
export const getCurrentTimeTool: Tool = {
  name: "get_current_time",
  description:
    "Return the current local date and time of the user's computer, including " +
    "the timezone. Use this whenever the user asks for the current time, date, or " +
    "what time it is.",
  inputSchema: {
    type: "object",
    properties: {},
    additionalProperties: false,
  },
  permission: ToolPermission.ReadOnly,
  requiresConfirmation: false,
  activityLabel: "Reading the current time…",

  async execute(): Promise<ToolResult> {
    const now = new Date();
    const data = {
      iso: now.toISOString(),
      local: now.toString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      unixSeconds: Math.floor(now.getTime() / 1000),
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      hour: now.getHours(),
      minute: now.getMinutes(),
      second: now.getSeconds(),
      weekday: now.toLocaleDateString(undefined, { weekday: "long" }),
    };
    return { success: true, tool: this.name, data };
  },
};
