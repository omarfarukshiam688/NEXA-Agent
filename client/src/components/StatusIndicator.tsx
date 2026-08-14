import type { VoiceStatus } from "shared";
import { AssistantState } from "shared";

export function StatusIndicator({
  state,
  voiceStatus,
  toolActivity,
}: {
  state: string;
  voiceStatus?: VoiceStatus;
  toolActivity?: string | null;
}) {
  let label = state.charAt(0).toUpperCase() + state.slice(1);
  let variant: "idle" | "thinking" | "error" = "idle";

  if (voiceStatus === "listening") {
    label = "Listening";
    variant = "idle";
  } else if (voiceStatus === "speaking") {
    label = "Speaking";
    variant = "thinking";
  } else if (state === AssistantState.Thinking) {
    variant = "thinking";
    label = toolActivity ?? "Thinking";
  } else if (state === AssistantState.Error) {
    variant = "error";
  }

  return (
    <div className="status-indicator">
      <span className={`status-dot status-${variant}`} />
      <span>Status: {label}</span>
    </div>
  );
}
