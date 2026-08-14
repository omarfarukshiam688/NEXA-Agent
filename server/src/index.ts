import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { config } from "./config/index.js";
import { healthRouter } from "./routes/health.js";
import { chatRouter } from "./routes/chat.js";
import { errorHandler, notFoundHandler } from "./utils/errors.js";
import { AssistantState } from "shared";
import { registerBuiltinTools } from "./services/tools/index.js";

const app = express();

registerBuiltinTools();

app.use(
  cors({
    origin: config.corsOrigins.length > 0 ? config.corsOrigins : true,
  }),
);

// Parse JSON bodies. If the body is malformed, fail with 400 (bad request)
// instead of letting the error bubble up as a 500 that makes the client
// believe the whole backend is down. `strict: false` also tolerates an empty
// body on routes that allow it.
app.use(
  express.json(),
  (err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err) {
      res.status(400).json({
        status: "error",
        message: "Request body must be valid JSON.",
        state: AssistantState.Error,
      });
      return;
    }
    next();
  },
);

app.get("/", (_req, res) => {
  res.json({ service: config.serviceName, message: "NEXA server is running." });
});

app.use("/api", healthRouter);
app.use("/api", chatRouter);

app.use(notFoundHandler);
app.use(errorHandler);

registerBuiltinTools();

const server = app.listen(config.port, () => {
  console.log(`[nexa] ${config.serviceName} listening on http://localhost:${config.port}`);
});

server.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(
      `[nexa] Port ${config.port} is already in use. Another NEXA server ` +
        `instance may still be running. Stop it before starting a new one.`,
    );
  } else {
    console.error("[nexa] Server error:", err.message);
  }
  process.exit(1);
});

export { app };
