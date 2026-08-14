import type { ConnectionState } from "../hooks/useBackendHealth";

export function ConnectionBadge({ state }: { state: ConnectionState }) {
  const text =
    state === "online"
      ? "Backend Connected"
      : state === "offline"
        ? "Backend Offline"
        : "Connecting...";
  return (
    <div className={`connection-badge connection-${state}`}>
      <span className="connection-dot" />
      {text}
    </div>
  );
}
