import { useCallback, useState } from "react";
import { sendChat } from "../api/client";
import type { ChatMessage, ChatResponse, ToolActivity } from "shared";
import { AssistantState } from "shared";

export interface ChatState {
  messages: ChatMessage[];
  state: `${AssistantState}`;
  error: string | null;
  /** Transient label shown while NEXA runs a local tool, e.g. "Reading workspace files…". */
  toolActivity: string | null;
  send: (text: string) => Promise<void>;
}

export function useChat(): ChatState {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [state, setState] = useState<`${AssistantState}`>(AssistantState.Idle);
  const [error, setError] = useState<string | null>(null);
  const [toolActivity, setToolActivity] = useState<string | null>(null);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) {
        setError("Message cannot be empty.");
        return;
      }
      if (state === AssistantState.Thinking) {
        return;
      }

      const userMessage: ChatMessage = { role: "user", content: trimmed };
      const history = messages;
      const nextMessages = [...history, userMessage];

      setMessages(nextMessages);
      setState(AssistantState.Thinking);
      setError(null);
      setToolActivity(null);

      try {
        const result: ChatResponse = await sendChat({
          message: trimmed,
          history,
        });
        // Surface a brief, human-readable activity hint while/after a tool runs.
        const label = pickActivityLabel(result.toolActivity);
        if (label) {
          setToolActivity(label);
        }
        setMessages([...nextMessages, { role: "assistant", content: result.message }]);
        setState(AssistantState.Idle);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
        setState(AssistantState.Error);
        setToolActivity(null);
      }
    },
    [messages, state],
  );

  return { messages, state, error, toolActivity, send };
}

/** Choose the first successful tool's label to show as a concise hint. */
function pickActivityLabel(activity?: ToolActivity[]): string | null {
  if (!activity || activity.length === 0) return null;
  const ok = activity.find((a) => a.success) ?? activity[0];
  return ok.label;
}
