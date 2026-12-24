"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUturnLeftIcon, TrashIcon } from "@heroicons/react/24/solid";
import {
  ERASER,
  MAX_POINTS,
  MAX_STROKES,
  PENS,
  SHEET,
  type Sheet,
  type Stroke,
  firstChange,
  paintDrawing,
  sheetFor,
  sheetStyle,
} from "@/lib/draw";
import { cardColor } from "@/lib/card-color";
import { useCloseRound } from "@/app/hooks/use-close-round";
import type { RoundView } from "@/app/hooks/use-round";
import { useSheet } from "@/app/hooks/use-sheet";
import { useLiveGame } from "./live-game";
import { RoundActions } from "./round-actions";

/** How often new ink is sent, if the last send is through. */
const SEND_MS = 250;
/** Points closer than this to the last one are left out. */
const MIN_STEP = 4;

const TOOL = "flex h-11 min-w-0 items-center justify-center rounded-xl";

/**
 * Fills the phone while someone draws: a slim bar with the word, the pens and
 * the buttons of the round, and the sheet in all the space that is left. The drawing lives here, outside of React, so lines
 * follow the finger at once. A timer sends what the server doesn't have yet.
 */
export function DrawPad({ view }: { view: RoundView }) {
  const { round, category } = view;
  const { send } = useLiveGame();
  const closing = useCloseRound(view);
  const [sheet, setSheet] = useState(round.drawing.sheet ?? { width: SHEET, height: SHEET });
  const [pen, setPen] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** The space for the sheet. */
  const spaceRef = useRef<HTMLDivElement>(null);
  const strokes = useRef<Stroke[]>([]);
  /** What the server has. */
  const known = useRef<Stroke[]>([]);
  /** The shape the server has from this phone. */
  const knownSheet = useRef<Sheet | null>(null);
  /** Until this phone draws, it shows what another one drew. */
  const isMine = useRef(false);
  const nextId = useRef(1);
  const activePointer = useRef<number | null>(null);
  /** The last sheet that was cleared, so that can be undone too. */
  const cleared = useRef<{ sheet: Sheet; strokes: Stroke[] } | null>(null);
  const frame = useRef(0);

  const roundId = round.id;
  const { draw, word, sheet: serverSheet, strokes: serverStrokes } = round.drawing;

  const paint = useCallback(() => {
    if (canvasRef.current) paintDrawing(canvasRef.current, sheet, strokes.current);
  }, [sheet]);
  useSheet(canvasRef, paint);

  const repaint = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(paint);
  }, [paint]);

  /** An empty sheet takes the shape of the space. With lines on it it stays. */
  const fitSheet = useCallback(() => {
    const space = spaceRef.current;
    if (!space || strokes.current.length > 0) return;
    if (space.clientWidth === 0 || space.clientHeight === 0) return;
    const next = sheetFor(space.clientWidth, space.clientHeight);
    setSheet((s) => (s.width === next.width && s.height === next.height ? s : next));
  }, []);

  useEffect(() => {
    if (!spaceRef.current) return;
    const observer = new ResizeObserver(fitSheet);
    observer.observe(spaceRef.current);
    return () => observer.disconnect();
  }, [fitSheet]);

  // While another phone draws, its sheet is shown instead of the own one.
  const [seen, setSeen] = useState(serverSheet);
  const [hasDrawn, setHasDrawn] = useState(false);
  if (seen !== serverSheet) {
    setSeen(serverSheet);
    if (!hasDrawn && serverSheet && serverStrokes.length > 0) setSheet(serverSheet);
  }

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
      if (isSending) return;
      // An empty sheet is sent for its shape, so the TV has it from the start.
      const isNewShape = strokes.current.length === 0 && knownSheet.current !== sheet;
      if (!isMine.current && !isNewShape) return;
      const at = firstChange(known.current, strokes.current) ?? (isNewShape ? 0 : null);
      if (at === null) return;
      isSending = true;
      const next = await send({
        type: "ink",
        roundId,
        draw,
        at,
        sheet,
        strokes: strokes.current.slice(at),
      });
      const answer = next?.state.round;
      if (answer?.id === roundId && answer.drawing.draw === draw) {
        known.current = answer.drawing.strokes;
        knownSheet.current = sheet;
      }
      isSending = false;
    }, SEND_MS);
    return () => clearInterval(timer);
  }, [send, roundId, draw, sheet]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const change = (next: Stroke[]) => {
    isMine.current = true;
    setHasDrawn(true);
    strokes.current = next;
    fitSheet();
    repaint();
  };

  const startStroke = (points: number[], withPen: number) => {
    if (strokes.current.length >= MAX_STROKES) return;
    change([...strokes.current, { id: nextId.current++, pen: withPen, points }]);
  };

  /** Where the finger is on the sheet; outside counts as the edge. */
  const toPoint = (event: { clientX: number; clientY: number }, box: DOMRect) => {
    const place = (value: number, side: number, units: number) =>
      Math.round(Math.min(1, Math.max(0, value / side)) * units);
    return [
      place(event.clientX - box.left, box.width, sheet.width),
      place(event.clientY - box.top, box.height, sheet.height),
    ];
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
    else if (cleared.current) {
      change(cleared.current.strokes);
      setSheet(cleared.current.sheet);
    }
    cleared.current = null;
  };

  const clear = () => {
    activePointer.current = null;
    if (strokes.current.length === 0) return;
    cleared.current = { sheet, strokes: strokes.current };
    change([]);
  };

  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <div
        className="on-color flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl p-1 pl-4 shadow-xl"
        style={{ backgroundColor: cardColor(category.color) }}
      >
        {/* Never wraps the buttons: the sheet must not move when they change. */}
        <p
          lang="de"
          className="line-clamp-2 min-w-0 flex-1 text-base leading-tight break-words hyphens-auto min-[501px]:text-xl"
        >
          Male: <b>{word}</b>
        </p>
        {/* A row of its own when the phone is held upright. */}
        <div className="on-white grid grid-cols-9 rounded-xl portrait:order-last portrait:-ml-3 portrait:w-[calc(100%+0.75rem)] landscape:w-72 min-[800px]:landscape:w-96">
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
          <button type="button" aria-label="Alles löschen" onClick={clear} className={TOOL}>
            <TrashIcon className="size-6" />
          </button>
        </div>
        <RoundActions
          view={view}
          closing={closing}
          questionCount={0}
          className="h-11 min-w-0 px-3 text-base font-semibold"
        />
      </div>
      <div ref={spaceRef} className="@container-size flex min-h-0 flex-1 items-center justify-center">
        <canvas
          ref={canvasRef}
          aria-label="Malfläche"
          className="block cursor-crosshair touch-none rounded-2xl bg-white shadow-xl [-webkit-touch-callout:none]"
          style={sheetStyle(sheet)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        />
      </div>
    </div>
  );
}
