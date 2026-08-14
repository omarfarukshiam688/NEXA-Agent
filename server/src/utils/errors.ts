import type { Request, Response, NextFunction } from "express";
import type { ErrorRequestHandler } from "express";

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ status: "error", message: "Not found" });
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // Avoid logging sensitive details; keep messages generic.
  console.error("[nexa] Unhandled error:", err instanceof Error ? err.message : err);
  if (res.headersSent) {
    return;
  }
  res.status(500).json({ status: "error", message: "Internal server error" });
};

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown> | unknown,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
