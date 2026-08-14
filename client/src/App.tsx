import { useEffect, useRef } from "react";
import { ConnectionBadge } from "./components/ConnectionBadge";
import { StatusIndicator } from "./components/StatusIndicator";
import { ChatInterface } from "./components/ChatInterface";
import { VoiceControl } from "./components/VoiceControl";
import { useBackendHealth } from "./hooks/useBackendHealth";
import { useChat } from "./hooks/useChat";
import { useVoice } from "./hooks/useVoice";
import { CURRENT_MODULE } from "shared";

export default function App() {
  const { state, health, error } = useBackendHealth();
  const { messages, state: chatState, error: chatError, toolActivity, send } = useChat();

  const voice = useVoice({
    onFinalTranscript: (text) => {
      void send(text);
    },
  });

  const spokenRef = useRef<string | null>(null);
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (
      last &&
      last.role === "assistant" &&
      last.content !== spokenRef.current &&
      !voice.listening
    ) {
      spokenRef.current = last.content;
      voice.speak(last.content);
    }
  }, [messages, voice]);

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="brand">NEXA</h1>
        <ConnectionBadge state={state} />
      </header>

      <main className="assistant-area">
        <StatusIndicator
          state={chatState}
          voiceStatus={voice.status}
          toolActivity={toolActivity}
        />

        {state === "loading" && (
          <p className="info">Checking backend connection...</p>
        )}
        {state === "offline" && (
          <p className="error-text">
            Backend unavailable. {error ? `(${error})` : ""} Start it with{" "}
            <code>npm run dev:server</code>.
          </p>
        )}
        {state === "online" && health && (
          <p className="info">
            Online — service: <strong>{health.service}</strong>
          </p>
        )}

        <VoiceControl voice={voice} />

        <ChatInterface
          messages={messages}
          state={chatState}
          error={chatError}
          onSend={send}
          interimTranscript={voice.interimTranscript}
          toolActivity={toolActivity}
        />
      </main>

      <footer className="app-footer">
        <span>{CURRENT_MODULE}</span>
      </footer>
    </div>
  );
}
