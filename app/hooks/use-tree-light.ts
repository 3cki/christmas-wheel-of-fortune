import { useEffect, useState } from "react";
import type { LiveRound } from "@/lib/live";

/** How long the light rests on the result before the challenge opens. */
const REST_MS = 1000;
const FIRST_HOP_MS = 100;
const LAST_HOP_MS = 480;

/** Pauses between hops: quick at first, slow at the end, `total` ms together. */
function hopDelays(total: number): number[] {
  const count = Math.max(2, Math.round(total / 200));
  const delays = Array.from(
    { length: count },
    (_, i) => FIRST_HOP_MS + (LAST_HOP_MS - FIRST_HOP_MS) * (i / (count - 1)) ** 3
  );
  const sum = delays.reduce((a, b) => a + b, 0);
  return delays.map((d) => (d * total) / sum);
}

/** Random categories, never the same twice in a row, ending on `target`. */
function hopPath(ids: string[], target: string, hops: number): string[] {
  const path = [target];
  while (path.length <= hops) {
    const others = ids.filter((id) => id !== path[0]);
    if (others.length === 0) break;
    path.unshift(others[Math.floor(Math.random() * others.length)]);
  }
  return path;
}

/**
 * The category whose bauble is lit. A new round sends the light hopping
 * through the tree until it stops on the round's category.
 */
export function useTreeLight(
  categoryIds: string[],
  round: LiveRound | null,
  isSpinning: boolean
): { litId: string | null; isDecided: boolean } {
  const [hop, setHop] = useState<{ roundId: string; categoryId: string; isLast: boolean } | null>(
    null
  );
  const roundId = round?.id;
  const target = round?.categoryId;
  const spinMs = round?.spinMs ?? 0;
  // As text, so that new session data with the same categories doesn't restart it.
  const idKey = categoryIds.join(" ");

  useEffect(() => {
    if (!isSpinning || !roundId || !target) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const delays = hopDelays(Math.max(spinMs - REST_MS, spinMs / 2));
    const path = hopPath(idKey.split(" "), target, delays.length);
    let timer: ReturnType<typeof setTimeout>;
    const show = (i: number) => {
      const isLast = i === path.length - 1;
      setHop({ roundId, categoryId: path[i], isLast });
      if (!isLast) timer = setTimeout(show, delays[i], i + 1);
    };
    timer = setTimeout(show, 0, 0);
    return () => clearTimeout(timer);
  }, [isSpinning, roundId, target, spinMs, idKey]);

  if (!round) return { litId: null, isDecided: false };
  if (!isSpinning) return { litId: round.categoryId, isDecided: round.open };
  if (hop?.roundId !== round.id) return { litId: null, isDecided: false };
  return { litId: hop.categoryId, isDecided: hop.isLast };
}
