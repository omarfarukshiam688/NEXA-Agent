import type { HealthResponse, StatusResponse } from "shared";
import { AssistantState, NEXA_SERVICE_NAME, CURRENT_MODULE } from "shared";

export function buildHealthResponse(): HealthResponse {
  return {
    status: "ok",
    service: NEXA_SERVICE_NAME,
    timestamp: new Date().toISOString(),
  };
}

export function buildStatusResponse(): StatusResponse {
  return {
    service: NEXA_SERVICE_NAME,
    running: true,
    state: AssistantState.Idle,
    module: CURRENT_MODULE,
    timestamp: new Date().toISOString(),
  };
}
