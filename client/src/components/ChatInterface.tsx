import { useState, useRef, useEffect } from "react";
import type { ChatMessage } from "shared";
import { AssistantState } from "shared";

interface ChatInterfaceProps {
  messages: ChatMessage[];
  state: `${AssistantState}`;
  error: string | null;
  onSend: (text: string) => Promise<void>;
  interimTranscript?: string;
  toolActivity?: string | null;
}

export function ChatInterface({ messages, state, error, onSend, interimTranscript, toolActivity }: ChatInterfaceProps) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, state]);

  async function handleSend() {
    const text = input;
    setInput("");
    await onSend(text);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  }

  return (
    <div className="chat">
      <div className="chat-log" ref={scrollRef}>
        {messages.length === 0 && (
          <p className="chat-empty">
            {interimTranscript
              ? interimTranscript
              : "Say hello to NEXA. Type a message or use the mic to start the conversation."}
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`chat-row chat-${m.role}`}>
            <span className="chat-role">{m.role === "user" ? "You" : "NEXA"}</span>
            <p className="chat-content">{m.content}</p>
          </div>
        ))}
        {state === AssistantState.Thinking && (
          <div className="chat-row chat-assistant">
            <span className="chat-role">NEXA</span>
            <p className="chat-content chat-thinking">
              {toolActivity ?? "Thinking…"}
            </p>
          </div>
        )}
      </div>

      {error && <p className="error-text">{error}</p>}

      <div className="chat-input">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          rows={2}
          disabled={state === AssistantState.Thinking}
        />
        <button
          onClick={() => void handleSend()}
          disabled={state === AssistantState.Thinking || input.trim().length === 0}
        >
          Send
        </button>
      </div>
    </div>
  );
}
