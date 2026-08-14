import type { UseVoice } from "../hooks/useVoice";

interface VoiceControlProps {
  voice: UseVoice;
}

export function VoiceControl({ voice }: VoiceControlProps) {
  const { supported, listening, speaking, status, interimTranscript, error, toggleListening } = voice;

  if (!supported) {
    return (
      <div className="voice">
        <div className="mic-button mic-disabled" aria-disabled="true" title="Not supported">
          <span className="mic-glyph">&#9888;</span>
        </div>
        <div className="voice-info">
          <p className="voice-label">Voice not supported</p>
          <p className="voice-hint">
            This browser does not expose the Web Speech API. Use a Chromium-based
            browser over HTTPS (or localhost) for speech-to-text.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="voice">
      <button
        type="button"
        className={`mic-button ${listening ? "mic-active" : ""} ${speaking ? "mic-speaking" : ""}`}
        onClick={() => toggleListening()}
        aria-pressed={listening}
        aria-label={listening ? "Stop listening" : "Start listening"}
      >
        <span className="mic-glyph">&#9678;</span>
      </button>

      <div className="voice-info">
        <p className="voice-label">
          {speaking
            ? "NEXA is speaking…"
            : listening
              ? "Listening… click the mic to stop"
              : "Click the mic and speak to NEXA"}
        </p>
        {interimTranscript && (
          <p className="voice-hint voice-interim">{interimTranscript}</p>
        )}
        <p className={`voice-status voice-${status}`}>{status}</p>
        {error && <p className="error-text voice-error">{error}</p>}
      </div>
    </div>
  );
}
