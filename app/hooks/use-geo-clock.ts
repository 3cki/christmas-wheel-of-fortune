"use client";

import { useEffect, useState } from "react";
import { type LiveRound, TIME_UP_GRACE_MS } from "@/lib/live";
import { useLiveGame } from "@/app/components/live-game";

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

/**
 * The seconds left to guess in a "geo" round, see `useCountdown`. Reports the
 * end to the server, which then shows the solution; the TV and the remote both
 * do, in case the other one is asleep.
 */
export function useGeoClock({ id: roundId, geo, showAnswer }: LiveRound): number | null {
  const { clockOffset, send } = useLiveGame();
  const { draw } = geo;
  const left = useCountdown(showAnswer ? null : geo.endsAt, clockOffset);

  // Again every second, in case it doesn't get through.
  useEffect(() => {
    if (left !== null && left * 1000 <= -TIME_UP_GRACE_MS) send({ type: "timeUp", roundId, draw });
  }, [left, send, roundId, draw]);

  return left;
}
