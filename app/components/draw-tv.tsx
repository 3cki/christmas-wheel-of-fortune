"use client";

import { useCallback, useEffect, useRef } from "react";
import { type Stroke, countPoints, paintDrawing } from "@/lib/draw";
import type { RoundView } from "@/app/hooks/use-round";
import { useSheet } from "@/app/hooks/use-sheet";

/** New lines arrive about this often and are drawn over the same time. */
const REPLAY_MS = 600;

/** On the TV: the drawing as it grows on the phone. The word stays secret. */
export function DrawContent({ view: { round } }: { view: RoundView }) {
  const { word, strokes, draw } = round.drawing;
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center gap-10">
      {/* The largest square that fits. */}
      <div className="@container-size flex h-full min-w-0 flex-1 items-center justify-end">
        <Drawing key={draw} strokes={strokes} />
      </div>
      <div className="flex w-1/3 shrink-0 flex-col gap-4 text-center">
        {round.showAnswer ? (
          <>
            <p className="text-3xl">Das war:</p>
            <p className="text-6xl font-bold break-words hyphens-auto text-primary" lang="de">
              {word}
            </p>
          </>
        ) : (
          <>
            <p className="text-5xl font-bold">Was ist das?</p>
            {strokes.length === 0 && (
              <p className="text-2xl">Gemalt wird auf der Fernbedienung. Nur dort steht das Wort.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Drawing({ strokes }: { strokes: Stroke[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useRef(strokes);
  /** How many points are on the sheet so far. */
  const shown = useRef(countPoints(strokes));

  const paint = useCallback(() => {
    if (canvasRef.current) paintDrawing(canvasRef.current, latest.current, shown.current);
  }, []);
  useSheet(canvasRef, paint);

  useEffect(() => {
    latest.current = strokes;
    const total = countPoints(strokes);
    // Less than before: something was taken back.
    const from = Math.min(shown.current, total);
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / REPLAY_MS));
      shown.current = from + (total - from) * progress;
      paint();
      if (shown.current < total) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [strokes, paint]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Zeichnung"
      className="block size-[min(100cqw,100cqh)] rounded-3xl bg-white shadow-xl"
    />
  );
}
