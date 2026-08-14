import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

// The server workspace runs from `server/`, but the project's `.env` lives at
// the monorepo root (parent of `server/`). Load it explicitly so that
// GEMINI_API_KEY / GEMINI_MODEL are always available regardless of cwd.
const __dirname = dirname(fileURLToPath(import.meta.url));
// Source: server/src/config -> compiled: server/dist/config. The project root
// `.env` is three levels up from the compiled file's directory.
const rootEnv = resolve(__dirname, "..", "..", "..", ".env");
dotenv.config({ path: rootEnv });
// Also pick up a workspace-local `.env` (server/.env) if present.
dotenv.config({ path: resolve(__dirname, "..", "..", ".env") });

function parseCorsOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export const config = {
  port: Number(process.env.PORT) || 3001,
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  serviceName: "nexa-server",
  workspaceDir: process.env.NEXA_WORKSPACE_DIR ?? "",
  gemini: {
    apiKey: process.env.GEMINI_API_KEY ?? "",
    model: process.env.GEMINI_MODEL || "gemini-flash-latest",
  },
} as const;
