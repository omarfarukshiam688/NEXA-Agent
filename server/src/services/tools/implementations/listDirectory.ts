import { promises as fs } from "node:fs";
import type { Tool } from "../registry.js";
import type { ToolResult } from "shared";
import { ToolPermission } from "shared";
import { resolveWithinWorkspace } from "../workspacePath.js";
import { ToolArgumentError } from "../errors.js";
import { config } from "../../../config/index.js";

/**
 * list_directory — read-only listing of a directory inside NEXA_WORKSPACE_DIR.
 *
 * The `path` argument must be relative to the workspace root. Absolute paths
 * and traversal attempts are rejected by `resolveWithinWorkspace`.
 */
export const listDirectoryTool: Tool = {
  name: "list_directory",
  description:
    "List the files and folders inside the user's NEXA workspace directory. " +
    "Provide a `path` relative to the workspace root (use '.' or empty string " +
    "for the workspace root itself). This is read-only and cannot access files " +
    "outside the workspace. Use this when the user asks what files they have, " +
    "or to explore the workspace.",
  inputSchema: {
    type: "object",
    properties: {
      path: {
        type: "string",
        description:
          "Relative path inside the NEXA workspace. Defaults to '.' (root).",
      },
    },
    additionalProperties: false,
  },
  permission: ToolPermission.ReadOnly,
  requiresConfirmation: false,
  activityLabel: "Listing workspace files…",

  async execute(args: Record<string, unknown>): Promise<ToolResult> {
    const rawPath =
      typeof args.path === "string" && args.path.length > 0 ? args.path : ".";

    const target = resolveWithinWorkspace(
      config.workspaceDir,
      rawPath,
    );

    let entries;
    try {
      entries = await fs.readdir(target, { withFileTypes: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        throw new ToolArgumentError(`Directory not found: ${rawPath}`);
      }
      if ((err as NodeJS.ErrnoException).code === "ENOTDIR") {
        throw new ToolArgumentError(`Path is not a directory: ${rawPath}`);
      }
      throw err;
    }

    const items = entries
      .filter((e) => e.name !== ".nexa-workspace-security")
      .map((e) => ({
        name: e.name,
        type: e.isDirectory() ? "directory" : e.isFile() ? "file" : "other",
      }))
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === "directory" ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    return {
      success: true,
      tool: this.name,
      data: { path: rawPath === "." ? "(workspace root)" : rawPath, items },
    };
  },
};
