"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Button } from "@heroui/react";
import clsx from "clsx";
import type { GameCategory } from "@/lib/game-types";
import { DUEL_AT, duelZoom, followRace, planRace, positionAt, raceTime } from "@/lib/race";
import { useGameSession } from "./game-context";
import { useLiveGame } from "./live-game";
import { Reindeer } from "./reindeer";
import styles from "./reindeer-race.module.css";

/** How long the finish stays on screen before the challenge opens. */
const REST_MS = 1200;

/** Width of the repeating pictures in the scenery, in heights. */
const TILE = 6;

const CONFETTI = ["#ffe08a", "#e6262f", "#2f9e6e", "#ffffff", "#7460ab"];

/** What lies over the picture at the end: close-up bars, banner, flash, confetti. */
function Finale({ winner, isFullScreen }: { winner?: GameCategory; isFullScreen: boolean }) {
  return (
    <div
      data-finale
      aria-hidden
      className={clsx(styles.finale, isFullScreen ? "fixed z-20" : "absolute")}
    >
      <p className={clsx(styles.banner, styles.duelBanner)}>Kopf an Kopf!</p>
      <div className={styles.flash} />
      {Array.from({ length: 48 }, (_, i) => (
        <i
          key={i}
          className={styles.confetti}
          style={
            {
              backgroundColor: CONFETTI[i % CONFETTI.length],
              left: `${(i * 37) % 100}%`,
              animationDelay: `${(i * 53) % 350}ms`,
              "--drift": `${((i * 29) % 40) - 20}cqw`,
              "--turn": `${360 + ((i * 97) % 720)}deg`,
            } as CSSProperties
          }
        />
      ))}
      {winner && (
        <p
          className={clsx(styles.banner, styles.winBanner)}
          style={{ backgroundColor: winner.color }}
        >
          {winner.label} gewinnt!
        </p>
      )}
    </div>
  );
}

/** One reindeer per category. The first over the line decides what is played. */
export function RaceTrack({
  categories,
  isCompact = false,
  startDelayMs = 0,
}: {
  categories: GameCategory[];
  /** Fills the box around it and follows the reindeer with a camera, for the phone. */
  isCompact?: boolean;
  /** Holds the start back, to stay behind a screen that hears of it later. */
  startDelayMs?: number;
}) {
  const { state, isSpinning } = useLiveGame();
  const { round } = state;
  const track = useRef<HTMLDivElement>(null);
  /** How far through the race this screen is, 0 to 1. */
  const progress = useRef(0);
  /** The close-up of the end, only while running. */
  const isZooming = useRef(false);
  const finale = useRef<HTMLDivElement>(null);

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
      const els = [...lanes.querySelectorAll<HTMLElement>("[data-runner]")];
      const finish = lanes.querySelector<HTMLElement>("[data-line]")!;
      const t = raceTime(progress.current);

      // The TV zooms its whole page, the phone only the track.
      const stage = isCompact ? lanes : lanes.closest<HTMLElement>("[data-stage]");
      if (stage && isZooming.current) {
        const width = stage.offsetWidth;
        const height = stage.offsetHeight;
        const rows = els.filter((el) => el.dataset.duel).map((el) => el.parentElement!);
        const row = rows[0].offsetHeight;
        const middle =
          (isCompact ? 0 : lanes.offsetTop) +
          (rows[0].offsetTop + rows[rows.length - 1].offsetTop + row) / 2;
        const widest = Math.max(...els.map((el) => el.offsetWidth));
        const max = Math.max(1, Math.min(2.4, (0.31 * height) / row, width / widest / 1.05));
        const zoom = duelZoom(progress.current, max);
        // Grows around the point that brings the two to the middle, as far as the
        // picture's edges allow. The bars (9% each) hide what is beyond them.
        const bar = height * 0.09;
        const top = Math.min(bar, Math.max(height * (1 - max) - bar, height * 0.6 - max * middle));
        const y = max > 1 ? (top * (zoom - 1)) / (max - 1) : 0;
        const x = width * 0.98 * (1 - zoom);
        stage.style.transition = "none";
        stage.style.transform = zoom > 1 ? `translate(${x}px, ${y}px) scale(${zoom})` : "";
      }

      if (isCompact) {
        const move = (el: HTMLElement, x: number) => {
          el.style.transform = `translate3d(${x}px, 0, 0)`;
        };
        const widths = els.map((el) => el.offsetWidth);
        const view = followRace(lanes.offsetWidth, Math.max(...widths), t);
        els.forEach((el, i) => move(el, view.nose(positionAt(runners[i], t)) - widths[i]));
        move(lanes.querySelector<HTMLElement>("[data-start]")!, view.startLine);
        // A little early, so that the winner's nose ends up past the line.
        move(finish, view.finishLine - 4);
        lanes.querySelectorAll<HTMLElement>("[data-scroll]").forEach((el) => {
          // Not the bounding box, which grows with the zoom.
          const tile = parseFloat(getComputedStyle(el).height) * TILE;
          move(el, -((view.camera * Number(el.dataset.scroll)) % tile || 0));
        });
        return;
      }
      const line = finish.offsetLeft;
      els.forEach((el, i) => {
        // The winner's nose ends up just past the line.
        const reach = line - el.offsetWidth + 8;
        el.style.transform = `translate3d(${positionAt(runners[i], t) * reach}px, 0, 0)`;
      });
    };
    place.current();
  }, [runners, isCompact]);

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
    const lanes = track.current!;
    const layers = [lanes, finale.current!];
    const stage = isCompact ? lanes : lanes.closest<HTMLElement>("[data-stage]");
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
      if (progress.current >= DUEL_AT && !lanes.classList.contains(styles.duel)) {
        layers.forEach((el) => el.classList.add(styles.duel));
        // Legs and snow slow down too.
        lanes.getAnimations({ subtree: true }).forEach((a) => a.updatePlaybackRate(0.35));
      }
      if (progress.current < 1) {
        frame = requestAnimationFrame(step);
        return;
      }
      lanes.classList.remove(styles.running);
      layers.forEach((el) => el.classList.add(styles.won));
    };
    const timer = setTimeout(() => {
      isZooming.current = true;
      lanes.classList.add(styles.running);
      frame = requestAnimationFrame(step);
    }, startDelayMs);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      isZooming.current = false;
      if (stage) {
        stage.style.transition = "transform 0.5s";
        stage.style.transform = "";
      }
      lanes.classList.remove(styles.running);
      layers.forEach((el) => el.classList.remove(styles.duel, styles.won));
    };
  }, [isSpinning, isOver, roundId, spinMs, startDelayMs, isCompact]);

  const overlay = isSpinning && (
    <div ref={finale} className="contents">
      <Finale winner={categories.find((c) => c.id === winnerId)} isFullScreen={!isCompact} />
    </div>
  );

  return (
    <>
      <div ref={track} className={clsx(styles.track, isCompact && styles.compact)}>
        {isCompact && (
          <>
            {/* What is further away moves slower. */}
            <div className={styles.scenery} aria-hidden>
              <div data-scroll={0.15} className={clsx(styles.tile, styles.hills)} />
              <div data-scroll={0.5} className={clsx(styles.tile, styles.trees)} />
              <div data-scroll={1} className={clsx(styles.tile, styles.fence)} />
            </div>
            <div className={styles.ground} aria-hidden>
              {categories.map((c) => (
                <div key={c.id}>
                  <div data-scroll={1} className={clsx(styles.tile, styles.snow)} />
                </div>
              ))}
            </div>
            <div data-start className={styles.start} aria-hidden />
          </>
        )}
        <div data-line className={styles.line} aria-hidden />
        {categories.map((c, i) => (
          <div key={c.id} className={styles.lane}>
            <div
              data-runner
              data-duel={runners[i].duel}
              className={clsx(
                styles.runner,
                isOver && c.id !== winnerId && "opacity-40"
              )}
            >
              <span className={styles.sled} style={{ backgroundColor: c.color }}>
                {c.label}
              </span>
              <span className={styles.puffs} aria-hidden>
                <i />
                <i />
                <i />
              </span>
              <Reindeer />
            </div>
          </div>
        ))}
      </div>
      {/* Outside the TV's page, which zooms. */}
      {overlay && (isCompact ? overlay : createPortal(overlay, document.body))}
    </>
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
