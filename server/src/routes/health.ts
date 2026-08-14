import { Router } from "express";
import { asyncHandler } from "../utils/errors.js";
import { buildHealthResponse, buildStatusResponse } from "../services/status.js";

export const healthRouter = Router();

healthRouter.get(
  "/health",
  asyncHandler((_req, res) => {
    res.json(buildHealthResponse());
  }),
);

healthRouter.get(
  "/status",
  asyncHandler((_req, res) => {
    res.json(buildStatusResponse());
  }),
);
