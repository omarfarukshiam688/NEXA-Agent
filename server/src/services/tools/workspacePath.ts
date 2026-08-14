import { resolve, normalize, isAbsolute, relative, sep } from "node:path";
import { ToolArgumentError, ToolConfigurationError } from "./errors.js";

/**
 * Resolve a user/LLM-supplied relative path against the configured workspace
 * root and guarantee the result stays INSIDE that root.
 *
 * Protections:
 * - Rejects absolute paths (e.g. "/etc/passwd", "C:\\Windows").
 * - Rejects path traversal ("../", "..\\", encoded variants).
 * - Normalizes separators and "." / ".." segments, then verifies the resolved
 *   path is still a descendant of `rootDir`.
 *
 * Returns the absolute, safe path on success. Throws a {@link ToolError} for
 * any escape attempt or misconfiguration.
 */
export function resolveWithinWorkspace(
  rootDir: string | undefined,
  relativePath: string,
): string {
  if (!rootDir || rootDir.trim().length === 0) {
    throw new ToolConfigurationError(
      "NEXA workspace is not configured on the server (NEXA_WORKSPACE_DIR).",
    );
  }
  if (typeof relativePath !== "string" || relativePath.trim().length === 0) {
    throw new ToolArgumentError("A relative path is required.");
  }

  const normalizedInput = normalize(relativePath.replace(/\\/g, "/"));

  if (isAbsolute(normalizedInput) || /^[A-Za-z]:[\\/]/.test(normalizedInput)) {
    throw new ToolArgumentError(
      "Absolute paths are not allowed. Provide a path relative to the workspace.",
    );
  }

  const root = resolve(rootDir);
  const candidate = resolve(root, normalizedInput);

  // Ensure the resolved path is the root or a strict descendant of it.
  const rel = relative(root, candidate);
  const escaped =
    rel === "" ? false : rel.split(sep).some((seg) => seg === ".." || seg === "");

  if (escaped || candidate !== resolve(candidate)) {
    throw new ToolArgumentError(
      "Path is outside the allowed NEXA workspace.",
    );
  }

  // Final belt-and-suspenders check.
  if (
    candidate !== root &&
    !candidate.startsWith(root + sep) &&
    !candidate.startsWith(root + "/")
  ) {
    throw new ToolArgumentError(
      "Path is outside the allowed NEXA workspace.",
    );
  }

  return candidate;
}

/** Re-export so tools can throw consistent argument errors. */
export { ToolArgumentError, ToolConfigurationError };
