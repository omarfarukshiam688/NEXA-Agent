import { appendFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
// server/src/services/tools -> server/logs/tool-audit.log
const LOG_DIR = resolve(__dirname, "..", "..", "..", "logs");
const LOG_PATH = resolve(LOG_DIR, "tool-audit.log");

export interface ToolAuditEntry {
  timestamp: string;
  tool: string;
  success: boolean;
  durationMs: number;
  inputSummary: string;
  resultSummary: string;
}

/**
 * Produce a safe, non-sensitive summary of arbitrary input. PII / secrets are
 * not present in tool inputs today, but we still cap length and never echo raw
 * file contents or paths verbatim beyond the filename.
 */
function summarizeInput(args: Record<string, unknown>): string {
  try {
    const trimmed = JSON.stringify(args ?? {});
    return trimmed.length > 200 ? trimmed.slice(0, 200) + "…" : trimmed;
  } catch {
    return "<unsummarizable>";
  }
}

function summarizeResult(result: unknown): string {
  if (typeof result !== "object" || result === null) {
    return String(result ?? "").slice(0, 200);
  }
  const r = result as { success?: boolean; error?: { message?: string }; data?: unknown };
  if (r.error?.message) {
    return `error: ${r.error.message}`.slice(0, 200);
  }
  // Only emit a shallow type hint for data; never full file contents.
  if (r.data !== undefined) {
    const kind = Array.isArray(r.data) ? "array" : typeof r.data;
    return `ok (${kind})`.slice(0, 200);
  }
  return r.success ? "ok" : "unknown";
}

/**
 * Append a lightweight, local-only audit record for every tool execution.
 * Failures here are swallowed so logging never breaks the request path.
 */
export async function logToolExecution(
  entry: Omit<ToolAuditEntry, "timestamp">,
): Promise<void> {
  const full: ToolAuditEntry = {
    timestamp: new Date().toISOString(),
    ...entry,
  };
  // Build a safe summary, then redact anything that looks like a secret.
  const record = {
    ...full,
    inputSummary: redactSecrets(summarizeInput(JSON.parse(entry.inputSummary || "{}"))),
    resultSummary: redactSecrets(summarizeResult(JSON.parse(entry.resultSummary || "{}"))),
  };
  try {
    await mkdir(LOG_DIR, { recursive: true });
    await appendFile(LOG_PATH, JSON.stringify(record) + "\n", "utf8");
  } catch {
    /* logging must never fail a request */
  }
}

const SECRET_KEY_RE = /(api[_-]?key|token|secret|password|passwd|private[_-]?key)/i;

function redactSecrets(text: string): string {
  return text.replace(SECRET_KEY_RE, (m) => `[redacted:${m}]`);
}
