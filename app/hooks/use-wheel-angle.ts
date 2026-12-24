import { useState } from "react";
import type { WheelSlice } from "@/lib/game-types";
import type { LiveRound } from "@/lib/live";

const MIN_SPIN_DEGREES = 360;

/** The slice a round stops on, or -1 if its category isn't on this wheel. */
function sliceIndex(slices: WheelSlice[], round: LiveRound): number {
  const matches = slices.flatMap((s, i) => (s.categoryId === round.categoryId ? [i] : []));
  return matches.length ? matches[round.pick % matches.length] : -1;
}

/** Next angle, at least one full turn on, that puts slice `index` at the top. */
function angleFor(index: number, sliceCount: number, from: number): number {
  const target = (((sliceCount - index) % sliceCount) * 360) / sliceCount;
  const start = from + MIN_SPIN_DEGREES;
  return start + ((((target - start) % 360) + 360) % 360);
}

/** Wheel rotation for the current round; each new round turns it further. */
export function useWheelAngle(slices: WheelSlice[], round: LiveRound | null): number {
  const [spun, setSpun] = useState<{ roundId: string | null; angle: number }>(() => {
    const index = round ? sliceIndex(slices, round) : -1;
    return round && index >= 0
      ? { roundId: round.id, angle: angleFor(index, slices.length, 0) }
      : { roundId: null, angle: 0 };
  });

  if (round && round.id !== spun.roundId) {
    const index = sliceIndex(slices, round);
    if (index >= 0) {
      const next = { roundId: round.id, angle: angleFor(index, slices.length, spun.angle) };
      setSpun(next);
      return next.angle;
    }
  }
  return spun.angle;
}
