"use client";

import { useCallback, useEffect, useRef } from "react";
import { type Sheet, type Stroke, countPoints, paintDrawing, sheetStyle } from "@/lib/draw";
import type { RoundView } from "@/app/hooks/use-round";
import { useSheet } from "@/app/hooks/use-sheet";

/** New lines arrive about this often and are drawn over the same time. */
const REPLAY_MS = 600;

/** On the TV: the drawing as it grows on the phone. The word stays secret. */
export function DrawContent({ view: { round } }: { view: RoundView }) {
  const { word, strokes, sheet, draw } = round.drawing;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="@container-size flex min-h-0 flex-1 items-center justify-center">
        {sheet && <Drawing key={draw} sheet={sheet} strokes={strokes} />}
      </div>
      <p className="text-center text-4xl font-bold">
        {round.showAnswer
          ? `Das war: ${word}`
          : strokes.length === 0
            ? "Gemalt wird auf der Fernbedienung."
            : "Was ist das?"}
      </p>
    </div>
  );
}

function Drawing({ sheet, strokes }: { sheet: Sheet; strokes: Stroke[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useRef(strokes);
  /** How many points are on the sheet so far. */
  const shown = useRef(countPoints(strokes));

  const paint = useCallback(() => {
    if (canvasRef.current) paintDrawing(canvasRef.current, sheet, latest.current, shown.current);
  }, [sheet]);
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
      className="block rounded-3xl bg-white shadow-xl"
      style={sheetStyle(sheet)}
    />
  );
}
