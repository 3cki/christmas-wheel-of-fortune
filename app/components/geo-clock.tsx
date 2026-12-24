"use client";

import { useEffect } from "react";

export function formatClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** From here on nobody may miss that their time is running out. */
const LAST_SECONDS = 20;

/** The time left to guess, as m:ss in white on red. */
export function GeoClock({ left, className = "" }: { left: number | null; className?: string }) {
  if (left === null) return null;
  return (
    <span
      role="timer"
      className={`on-danger rounded-xl px-3 py-1 font-bold tabular-nums ${className}`}
    >
      {left <= 0 ? "Zeit um!" : formatClock(left)}
    </span>
  );
}

/**
 * Lies over the map for the last seconds: a red frame and a big countdown.
 * Taps go through to the map.
 */
export function LastSeconds({ left, hasPin }: { left: number | null; hasPin: boolean }) {
  const isShown = left !== null && left > 0 && left <= LAST_SECONDS;
  // Only Android phones can; iPhones ignore it.
  useEffect(() => {
    if (isShown) navigator.vibrate?.([300, 150, 300]);
  }, [isShown]);

  if (!isShown) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center pt-16">
      <div aria-hidden className="absolute inset-0 animate-pulse border-8 border-[hsl(351_61%_47%)]" />
      <p
        role="alert"
        className="on-danger rounded-2xl px-6 py-3 text-center shadow-xl"
      >
        <span className="block text-xl font-bold">
          {hasPin ? "Gleich ist Schluss!" : "Schnell, setz deinen Pin!"}
        </span>
        <span aria-hidden className="block text-6xl font-bold tabular-nums">
          {left}
        </span>
      </p>
    </div>
  );
}
