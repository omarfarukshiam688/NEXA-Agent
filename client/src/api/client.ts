import type { HealthResponse, ChatRequest, ChatResponse } from "shared";

const API_BASE = "/api";

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/health`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Health request failed with status ${res.status}`);
  }
  const data = (await res.json()) as HealthResponse;
  if (typeof data?.status !== "string" || typeof data?.service !== "string") {
    throw new Error("Unexpected health response shape");
  }
  return data;
}

export async function sendChat(payload: ChatRequest): Promise<ChatResponse> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    let message = "Request failed. Please try again.";
    try {
      const data = (await res.json()) as { message?: string };
      if (typeof data?.message === "string") {
        message = data.message;
      }
    } catch {
      /* ignore parse errors, use generic message */
    }
    throw new Error(message);
  }

  const data = (await res.json()) as ChatResponse;
  if (typeof data?.message !== "string" || typeof data?.state !== "string") {
    throw new Error("Unexpected chat response shape");
  }
  return data;
}
