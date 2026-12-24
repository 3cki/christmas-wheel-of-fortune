import { useCallback, useRef, useState } from "react";
import type { LiveTranslation } from "@/lib/live";

type AudioStatus = "idle" | "loading" | "playing" | "blocked" | "error";

/** Reads a translated sentence out loud through /api/tts. */
export function useSentenceAudio(categoryId: string, translation: LiveTranslation | null) {
  const [status, setStatus] = useState<AudioStatus>("idle");
  // One element for the whole round: once a click has started it, browsers
  // also let it play without one (when the remote control asks for it).
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loaded = useRef("");
  const requestId = useRef(0);

  const text = translation?.sentence;
  const languageCode = translation?.languageCode;

  const play = useCallback(async () => {
    if (!text || !languageCode) return;
    const id = ++requestId.current;
    const audio = (audioRef.current ??= new Audio());
    audio.onended = () => setStatus("idle");

    try {
      const key = `${languageCode}:${text}`;
      if (loaded.current !== key) {
        setStatus("loading");
        audio.pause();
        const response = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ categoryId, text, languageCode }),
        });
        if (!response.ok) throw new Error("TTS failed");
        const data = await response.json();
        if (id !== requestId.current) return;
        audio.src = `data:audio/mp3;base64,${data.audio}`;
        loaded.current = key;
      }
      audio.currentTime = 0;
      await audio.play();
      setStatus("playing");
    } catch (error) {
      if (id !== requestId.current) return;
      const isBlocked = error instanceof DOMException && error.name === "NotAllowedError";
      if (!isBlocked) console.error("Failed to play audio:", error);
      setStatus(isBlocked ? "blocked" : "error");
    }
  }, [categoryId, text, languageCode]);

  /** Changes with the sentence, so an effect returning it stops the old one. */
  const stop = useCallback(() => {
    requestId.current += 1;
    audioRef.current?.pause();
    setStatus("idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, languageCode]);

  return { status, play, stop };
}
