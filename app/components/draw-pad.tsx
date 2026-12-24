"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUturnLeftIcon, TrashIcon } from "@heroicons/react/24/solid";
import {
  ERASER,
  MAX_POINTS,
  MAX_STROKES,
  PENS,
  SHEET,
  type Stroke,
  firstChange,
  paintDrawing,
} from "@/lib/draw";
import type { LiveRound } from "@/lib/live";
import { useSheet } from "@/app/hooks/use-sheet";
import { useLiveGame } from "./live-game";

/** How often new ink is sent, if the last send is through. */
const SEND_MS = 250;
/** Points closer than this to the last one are left out. */
const MIN_STEP = 4;

const TOOL = "flex h-11 min-w-0 items-center justify-center rounded-xl";

/**
 * The sheet on the phone. The drawing lives here, outside of React, so lines
 * follow the finger at once. A timer sends what the server doesn't have yet.
 */
export function DrawPad({ round }: { round: LiveRound }) {
  const { send } = useLiveGame();
  const [pen, setPen] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  /** What the server has. */
  const known = useRef<Stroke[]>([]);
  /** Until this phone draws, it shows what another one drew. */
  const isMine = useRef(false);
  const nextId = useRef(1);
  const activePointer = useRef<number | null>(null);
  /** The last sheet that was cleared, so that can be undone too. */
  const cleared = useRef<Stroke[] | null>(null);
  const frame = useRef(0);

  const roundId = round.id;
  const { draw, strokes: serverStrokes } = round.drawing;

  const paint = useCallback(() => {
    if (canvasRef.current) paintDrawing(canvasRef.current, strokes.current);
  }, []);
  useSheet(canvasRef, paint);

  const repaint = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(paint);
  }, [paint]);

  useEffect(() => {
    if (isMine.current) return;
    strokes.current = serverStrokes;
    known.current = serverStrokes;
    nextId.current = Math.max(0, ...serverStrokes.map((s) => s.id)) + 1;
    repaint();
  }, [serverStrokes, repaint]);

  useEffect(() => {
    let isSending = false;
    const timer = setInterval(async () => {
      if (isSending || !isMine.current) return;
      const at = firstChange(known.current, strokes.current);
      if (at === null) return;
      isSending = true;
      const next = await send({
        type: "ink",
        roundId,
        draw,
        at,
        strokes: strokes.current.slice(at),
      });
      const answer = next?.state.round;
      if (answer?.id === roundId && answer.drawing.draw === draw) {
        known.current = answer.drawing.strokes;
      }
      isSending = false;
    }, SEND_MS);
    return () => clearInterval(timer);
  }, [send, roundId, draw]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const change = (next: Stroke[]) => {
    isMine.current = true;
    strokes.current = next;
    repaint();
  };

  const startStroke = (points: number[], withPen: number) => {
    if (strokes.current.length >= MAX_STROKES) return;
    change([...strokes.current, { id: nextId.current++, pen: withPen, points }]);
  };

  /** Where the finger is on the sheet; outside counts as the edge. */
  const toPoint = (event: { clientX: number; clientY: number }, box: DOMRect) => {
    const place = (value: number) =>
      Math.round(Math.min(1, Math.max(0, value / box.width)) * SHEET);
    return [place(event.clientX - box.left), place(event.clientY - box.top)];
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    // Only the first finger draws, not the palm.
    if (activePointer.current !== null || event.button !== 0) return;
    activePointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    startStroke(toPoint(event, event.currentTarget.getBoundingClientRect()), pen);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerId !== activePointer.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    // All the positions since the last frame, not just the newest.
    const events = event.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const each of events.length ? events : [event.nativeEvent]) {
      const last = strokes.current.at(-1);
      if (!last) return;
      const [x, y] = toPoint(each, box);
      const [lastX, lastY] = last.points.slice(-2);
      if (Math.hypot(x - lastX, y - lastY) < MIN_STEP) continue;
      if (last.points.length >= MAX_POINTS * 2) {
        startStroke([lastX, lastY, x, y], last.pen);
      } else {
        change([...strokes.current.slice(0, -1), { ...last, points: [...last.points, x, y] }]);
      }
    }
  };

  const onPointerEnd = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerId === activePointer.current) activePointer.current = null;
  };

  const undo = () => {
    // A finger may still be down on the line that goes.
    activePointer.current = null;
    if (strokes.current.length > 0) change(strokes.current.slice(0, -1));
    else if (cleared.current) change(cleared.current);
    cleared.current = null;
  };

  const clear = () => {
    activePointer.current = null;
    if (strokes.current.length === 0) return;
    cleared.current = strokes.current;
    change([]);
  };

  return (
    <div
      data-draw-pad
      className="flex h-full flex-col items-center justify-center gap-2 min-[501px]:portrait:flex-row"
    >
      {/* The largest square that fits. */}
      <div className="@container-size flex min-h-0 w-full flex-1 items-center justify-center min-[501px]:portrait:h-full min-[501px]:portrait:w-auto">
        <canvas
          ref={canvasRef}
          aria-label="Malfläche"
          className="block size-[min(100cqw,100cqh)] cursor-crosshair touch-none rounded-2xl bg-white shadow-xl [-webkit-touch-callout:none]"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        />
      </div>
      <div className="grid w-full shrink-0 grid-cols-9 gap-1 rounded-2xl bg-white p-1 shadow-xl min-[501px]:portrait:w-28 min-[501px]:portrait:grid-cols-2">
        {PENS.map(({ label, color }, i) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            aria-pressed={pen === i}
            onClick={() => setPen(i)}
            className={`${TOOL} ${pen === i ? "bg-default-300" : ""}`}
          >
            {i === ERASER ? (
              <span aria-hidden className="h-5 w-7 -rotate-12 rounded-md border-2 border-default-600 bg-danger-200" />
            ) : (
              <span aria-hidden className="size-7 rounded-full" style={{ backgroundColor: color }} />
            )}
          </button>
        ))}
        <button type="button" aria-label="Rückgängig" onClick={undo} className={TOOL}>
          <ArrowUturnLeftIcon className="size-6" />
        </button>
        <button type="button" aria-label="Alles löschen" onClick={clear} className={`${TOOL} text-danger`}>
          <TrashIcon className="size-6" />
        </button>
      </div>
    </div>
  );
}
