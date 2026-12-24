"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Button } from "@heroui/react";
import clsx from "clsx";
import type { GameCategory } from "@/lib/game-types";
import { planRace, positionAt } from "@/lib/race";
import { useGameSession } from "./game-context";
import { useLiveGame } from "./live-game";
import { Reindeer } from "./reindeer";
import styles from "./reindeer-race.module.css";

/** How long the finish stays on screen before the challenge opens. */
const REST_MS = 1200;

/** One reindeer per category. The first over the line decides what is played. */
export function RaceTrack({
  categories,
  isCompact = false,
  startDelayMs = 0,
}: {
  categories: GameCategory[];
  /** Fills the box around it with bigger names, for the phone. */
  isCompact?: boolean;
  /** Holds the start back, to stay behind a screen that hears of it later. */
  startDelayMs?: number;
}) {
  const { state, isSpinning } = useLiveGame();
  const { round } = state;
  const track = useRef<HTMLDivElement>(null);
  /** How far through the race this screen is, 0 to 1. */
  const progress = useRef(0);

  // As text, so that new session data with the same categories doesn't restart it.
  const idKey = categories.map((c) => c.id).join(" ");
  const roundId = round?.id;
  const winnerId = round?.categoryId;
  const spinMs = round?.spinMs ?? 0;
  const runners = useMemo(
    () => planRace(idKey.split(" "), winnerId ?? "", roundId ?? ""),
    [idKey, winnerId, roundId]
  );
  const isOver = !isSpinning && round?.open === true;

  // The positions change every frame, so they bypass React.
  const place = useRef(() => {});
  useLayoutEffect(() => {
    place.current = () => {
      const lanes = track.current;
      if (!lanes) return;
      const line = lanes.querySelector<HTMLElement>("[data-line]")!.offsetLeft;
      lanes.querySelectorAll<HTMLElement>("[data-runner]").forEach((el, i) => {
        const covered = positionAt(runners[i], progress.current);
        // The winner's nose ends up just past the line.
        const reach = line - el.offsetWidth + (covered >= 1 ? 20 : 0);
        el.style.transform = `translate3d(${covered * reach}px, 0, 0)`;
      });
    };
    place.current();
  }, [runners]);

  useEffect(() => {
    if (!track.current) return;
    const observer = new ResizeObserver(() => place.current());
    observer.observe(track.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    progress.current = isOver ? 1 : 0;
    place.current();
    if (!isSpinning) return;
    const lanes = track.current;
    const duration = Math.max(spinMs - REST_MS, spinMs / 2);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // No running, only the finish, and not before the other screens show it.
      const timer = setTimeout(() => {
        progress.current = 1;
        place.current();
      }, startDelayMs + duration);
      return () => clearTimeout(timer);
    }
    let start: number | undefined;
    let frame = 0;
    const step = (now: number) => {
      start ??= now;
      progress.current = Math.min(1, (now - start) / duration);
      place.current();
      if (progress.current < 1) frame = requestAnimationFrame(step);
      else lanes?.classList.remove(styles.running);
    };
    const timer = setTimeout(() => {
      lanes?.classList.add(styles.running);
      frame = requestAnimationFrame(step);
    }, startDelayMs);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      lanes?.classList.remove(styles.running);
    };
  }, [isSpinning, isOver, roundId, spinMs, startDelayMs]);

  return (
    <div ref={track} className={clsx(styles.track, isCompact && styles.compact)}>
      <div data-line className={styles.line} aria-hidden />
      {categories.map((c) => (
        <div key={c.id} className={styles.lane}>
          <div
            data-runner
            className={clsx(
              styles.runner,
              isOver && c.id !== winnerId && "opacity-40"
            )}
          >
            <span className={styles.sled} style={{ backgroundColor: c.color }}>
              {c.label}
            </span>
            <Reindeer />
          </div>
        </div>
      ))}
    </div>
  );
}

/** The race on the TV, with the button that starts it. */
export default function ReindeerRace({ categories }: { categories: GameCategory[] }) {
  const { settings } = useGameSession();
  const { state, isSpinning, pending, send } = useLiveGame();
  const isOver = !isSpinning && state.round?.open === true;

  return (
    <>
      <RaceTrack categories={categories} />
      <Button
        size="lg"
        className={clsx(
          "on-sky absolute bottom-[calc(74%+1.5rem)] left-8 h-20 px-8 text-3xl transition-opacity",
          (isSpinning || isOver) && "pointer-events-none opacity-0"
        )}
        startContent={
          settings.spinImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img alt="" src={settings.spinImageUrl} className="h-16 w-auto object-contain" />
          )
        }
        isDisabled={isSpinning || isOver || pending !== null}
        onPress={() => send({ type: "spin" })}
      >
        Rennen starten
      </Button>
    </>
  );
}
