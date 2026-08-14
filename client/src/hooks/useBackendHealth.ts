import { useEffect, useState } from "react";
import { fetchHealth } from "../api/client";
import type { HealthResponse } from "shared";

export type ConnectionState = "loading" | "online" | "offline";

export function useBackendHealth(pollMs = 10000): {
  state: ConnectionState;
  health: HealthResponse | null;
  error: string | null;
} {
  const [state, setState] = useState<ConnectionState>("loading");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      try {
        const data = await fetchHealth();
        if (cancelled) return;
        setHealth(data);
        setState("online");
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setState("offline");
        setError(err instanceof Error ? err.message : "Unknown error");
      }
    }

    check();
    const id = setInterval(check, pollMs);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [pollMs]);

  return { state, health, error };
}
