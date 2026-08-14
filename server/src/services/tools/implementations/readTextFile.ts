import { promises as fs } from "node:fs";
import type { Tool } from "../registry.js";
import type { ToolResult } from "shared";
import { ToolPermission } from "shared";
import { resolveWithinWorkspace } from "../workspacePath.js";
import { ToolArgumentError } from "../errors.js";
import { config } from "../../../config/index.js";

/** Allowed text extensions. Anything else is refused to avoid leaking binaries. */
const ALLOWED_EXTENSIONS = new Set([
  ".txt",
  ".md",
  ".json",
  ".csv",
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".css",
  ".html",
]);

/** Refuse to read files larger than 1 MB. */
const MAX_FILE_BYTES = 1024 * 1024;

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
}

/**
 * read_text_file — read a text file inside NEXA_WORKSPACE_DIR.
 *
 * Security:
 * - Path is resolved and confined to the workspace (no traversal, no absolute).
 * - Only whitelisted text extensions are permitted.
 * - Files above a size cap are refused to prevent memory exhaustion.
 * - File contents are returned to the LLM only (never logged verbatim).
 */
export const readTextFileTool: Tool = {
  name: "read_text_file",
  description:
    "Read the text contents of a file inside the NEXA workspace. Provide a " +
    "`path` relative to the workspace root (e.g. 'notes.txt' or 'docs/readme.md'). " +
    "Supported text files include .txt, .md, .json, .csv, .ts, .tsx, .js, .jsx, .css, " +
    ".html. This is read-only and cannot access files outside the workspace. Use this " +
    "when the user asks NEXA to read or summarize a specific file.",
  inputSchema: {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "Relative path of the text file inside the workspace.",
      },
    },
    required: ["path"],
    additionalProperties: false,
  },
  permission: ToolPermission.ReadOnly,
  requiresConfirmation: false,
  activityLabel: "Reading a workspace file…",

  async execute(args: Record<string, unknown>): Promise<ToolResult> {
    if (typeof args.path !== "string" || args.path.trim().length === 0) {
      throw new ToolArgumentError("A 'path' argument is required.");
    }

    const target = resolveWithinWorkspace(
      config.workspaceDir,
      args.path,
    );

    const ext = extensionOf(target);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new ToolArgumentError(
        `Unsupported file type "${ext || "(none)"}". Only text files may be read.`,
      );
    }

    let stat;
    try {
      stat = await fs.stat(target);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        throw new ToolArgumentError(`File not found: ${args.path}`);
      }
      throw err;
    }

    if (stat.isDirectory()) {
      throw new ToolArgumentError(`Path is a directory, not a file: ${args.path}`);
    }
    if (stat.size > MAX_FILE_BYTES) {
      throw new ToolArgumentError(
        `File is too large to read (${(stat.size / 1024).toFixed(0)} KB; limit 1024 KB).`,
      );
    }

    let content: string;
    try {
      content = await fs.readFile(target, "utf8");
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "EISDIR") {
        throw new ToolArgumentError(`Path is a directory: ${args.path}`);
      }
      // Could be a binary file masquerading with a text extension.
      throw new ToolArgumentError(
        "Could not decode file as text (it may be binary).",
      );
    }

    return {
      success: true,
      tool: this.name,
      data: {
        path: args.path,
        bytes: Buffer.byteLength(content, "utf8"),
        lineCount: content.split(/\r\n|\r|\n/).length,
        content,
      },
    };
  },
};
