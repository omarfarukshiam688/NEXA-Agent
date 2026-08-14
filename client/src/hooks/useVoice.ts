import { useCallback, useEffect, useRef, useState } from "react";
import type { VoiceStatus } from "shared";

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognition(): SpeechRecognitionCtor | null {
  const w = window as any;
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  return typeof Ctor === "function" ? (Ctor as SpeechRecognitionCtor) : null;
}

export interface UseVoiceOptions {
  lang?: string;
  /** Called with finalized transcript when the user stops speaking. */
  onFinalTranscript?: (text: string) => void;
}

export interface UseVoice {
  supported: boolean;
  listening: boolean;
  speaking: boolean;
  status: VoiceStatus;
  interimTranscript: string;
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
  speak: (text: string) => void;
  cancelSpeaking: () => void;
}

export function useVoice(options: UseVoiceOptions = {}): UseVoice {
  const { lang = "en-US", onFinalTranscript } = options;

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const supportedRef = useRef<boolean>(false);
  const listeningRef = useRef<boolean>(false);
  const onFinalRef = useRef<((text: string) => void) | undefined>(onFinalTranscript);
  const lastEmittedRef = useRef<string | null>(null);

  const [supported, setSupported] = useState<boolean>(false);
  const [listening, setListening] = useState<boolean>(false);
  const [speaking, setSpeaking] = useState<boolean>(false);
  const [interimTranscript, setInterimTranscript] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  useEffect(() => {
    const Ctor = getSpeechRecognition();
    if (!Ctor) {
      supportedRef.current = false;
      setSupported(false);
      return;
    }

    supportedRef.current = true;
    setSupported(true);

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = lang;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: any) => {
      let interim = "";
      let final = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? "";
        if (result.isFinal) {
          final += text;
        } else {
          interim += text;
        }
      }
      if (interim) setInterimTranscript(interim);
      const finalText = final.trim();
      if (finalText) {
        setInterimTranscript("");
        // Continuous recognition can re-deliver an already-finalized phrase
        // (or fire onresult more than once for the same utterance). Drop
        // duplicates so the same transcript is never submitted twice.
        if (finalText !== lastEmittedRef.current) {
          lastEmittedRef.current = finalText;
          onFinalRef.current?.(finalText);
        }
      }
    };

    recognition.onerror = (event: any) => {
      const name = event?.error;
      if (name === "no-speech" || name === "aborted") {
        return;
      }
      setError(
        name === "not-allowed"
          ? "Microphone permission denied."
          : `Speech recognition error: ${name ?? "unknown"}.`,
      );
    };

    recognition.onend = () => {
      listeningRef.current = false;
      setListening(false);
      setInterimTranscript("");
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.abort();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
    };
  }, [lang]);

  const startListening = useCallback(() => {
    if (!supportedRef.current || listeningRef.current || !recognitionRef.current) {
      return;
    }
    setError(null);
    listeningRef.current = true;
    setListening(true);
    lastEmittedRef.current = null;
    try {
      recognitionRef.current.start();
    } catch {
      /* start() throws if already started; ignore */
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current && listeningRef.current) {
      recognitionRef.current.stop();
    }
    listeningRef.current = false;
    setListening(false);
  }, []);

  const toggleListening = useCallback(() => {
    if (listeningRef.current) {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  const speak = useCallback((text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const synthesis = window.speechSynthesis;
    synthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synthesis.speak(utterance);
  }, [lang]);

  const cancelSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const status: VoiceStatus = !supported
    ? "unsupported"
    : speaking
      ? "speaking"
      : listening
        ? "listening"
        : "idle";

  return {
    supported,
    listening,
    speaking,
    status,
    interimTranscript,
    error,
    startListening,
    stopListening,
    toggleListening,
    speak,
    cancelSpeaking,
  };
}
