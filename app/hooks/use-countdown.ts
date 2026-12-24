"use client";

import { useEffect, useState } from "react";

const TICK_MS = 250;

/**
 * The seconds left until a time on the server's clock, below 0 once it has
 * passed, or null without one. Add `clockOffset` to Date.now() for that clock.
 */
export function useCountdown(endsAt: number | null, clockOffset: number): number | null {
  // Kept with its end time, so a new place never starts with the old seconds.
  const [clock, setClock] = useState<{ endsAt: number; left: number } | null>(null);

  useEffect(() => {
    if (endsAt === null) return;
    const timer = setInterval(() => {
      const left = Math.ceil((endsAt - Date.now() - clockOffset) / 1000);
      setClock((c) => (c?.endsAt === endsAt && c.left === left ? c : { endsAt, left }));
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [endsAt, clockOffset]);

  return clock !== null && clock.endsAt === endsAt ? clock.left : null;
}
