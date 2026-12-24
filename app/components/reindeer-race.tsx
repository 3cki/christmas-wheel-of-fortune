"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Button } from "@heroui/react";
import clsx from "clsx";
import type { GameCategory } from "@/lib/game-types";
import { DUEL_AT, duelZoom, followRace, planRace, raceTime, type RaceView } from "@/lib/race";
import { useGameSession } from "./game-context";
import { useLiveGame } from "./live-game";
import { Reindeer } from "./reindeer";
import styles from "./reindeer-race.module.css";

/** How long the finish stays on screen before the challenge opens. */
const REST_MS = 1200;

/** Width of the repeating pictures in the scenery, in heights. */
const TILE = 6;

interface Lane {
  category: GameCategory;
  /** The runner's place in the plan of the race. */
  index: number;
  duel?: "winner" | "rival";
}

/** Scenery, lines and runners. The parent has the `track` class. */
function TrackContent({
  runners,
  hasHills,
  winnerId,
}: {
  runners: Lane[];
  /** The TV has the mountains of the Backdrop. */
  hasHills: boolean;
  /** Once the race is over, to fade the others. */
  winnerId?: string;
}) {
  return (
    <>
      {/* What is further away moves slower. */}
      <div className={styles.scenery} aria-hidden>
        {hasHills && (
          <div data-scroll={0.15} className={clsx(styles.tile, styles.hills)} />
        )}
        <div data-scroll={0.5} className={clsx(styles.tile, styles.trees)} />
        <div data-scroll={1} className={clsx(styles.tile, styles.fence)} />
      </div>
      <div className={styles.ground} aria-hidden>
        {runners.map(({ category }) => (
          <div key={category.id}>
            <div data-scroll={1} className={clsx(styles.tile, styles.snow)} />
          </div>
        ))}
      </div>
      <div data-start className={styles.start} aria-hidden />
      <div data-line className={styles.line} aria-hidden />
      {runners.map(({ category, index, duel }) => (
        <div key={category.id} className={styles.lane}>
          <div
            data-runner={index}
            data-duel={duel}
            className={clsx(
              styles.runner,
              winnerId && category.id !== winnerId && "opacity-40"
            )}
          >
            <span className={styles.sled} style={{ backgroundColor: category.color }}>
              {category.label}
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
    </>
  );
}

/** Tilt of the close-up in degrees. The split screen has its own in the CSS. */
const TILT = 3;

const CONFETTI = ["#ffe08a", "#e6262f", "#2f9e6e", "#ffffff", "#7460ab"];

/** What lies over the picture at the end: close-up bars, banner, flash, confetti. */
function Finale({
  winner,
  split,
  isFullScreen,
}: {
  winner?: GameCategory;
  /** The two of the duel, if their lanes are too far apart for one close-up. */
  split?: Lane[];
  isFullScreen: boolean;
}) {
  return (
    <div
      data-finale
      aria-hidden
      className={clsx(styles.finale, isFullScreen ? "fixed z-20" : "absolute")}
    >
      {split && (
        <div data-split className={styles.split}>
          {split.map((lane) => (
            <div key={lane.index} className={styles.half}>
              <div data-half className={clsx(styles.track, styles.compact, styles.close)}>
                <TrackContent runners={[lane]} hasHills />
              </div>
            </div>
          ))}
        </div>
      )}
      {Array.from({ length: 8 }, (_, i) => (
        <i
          key={i}
          className={styles.streak}
          style={{ top: `${14 + ((i * 41) % 73)}%`, animationDelay: `${(i * 170) % 900}ms` }}
        />
      ))}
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
  /** Fills the box around it and brings its own sky, for the phone. */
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
  const lanes: Lane[] = categories.map((category, index) => ({
    category,
    index,
    duel: runners[index].duel,
  }));
  const duel = lanes.filter((lane) => lane.duel);
  const isSplit = duel.length === 2 && duel[1].index - duel[0].index > 1;

  // The positions change every frame, so they bypass React.
  const place = useRef(() => {});
  useLayoutEffect(() => {
    place.current = () => {
      const lanes = track.current;
      if (!lanes) return;
      const t = raceTime(progress.current);

      // The TV zooms its whole page, the phone only the track.
      const stage = isCompact ? lanes : lanes.closest<HTMLElement>("[data-stage]");
      if (stage && isZooming.current && !isSplit) {
        const width = stage.offsetWidth;
        const height = stage.offsetHeight;
        const els = [...lanes.querySelectorAll<HTMLElement>("[data-runner]")];
        const rows = els.filter((el) => el.dataset.duel).map((el) => el.parentElement!);
        const row = rows[0].offsetHeight;
        const middle =
          (isCompact ? 0 : lanes.offsetTop) +
          (rows[0].offsetTop + rows[rows.length - 1].offsetTop + row) / 2;
        const widest = Math.max(...els.map((el) => el.offsetWidth));
        const max = Math.max(1, Math.min(2.4, (0.31 * height) / row, width / widest / 1.05));
        const zoom = duelZoom(progress.current, max);
        // Grows around the point that brings the two to the middle, as far as the
        // picture's edges allow. The bars (9% each) hide a little beyond them.
        const bar = height * 0.05;
        const top = Math.min(bar, Math.max(height * (1 - max) - bar, height * 0.6 - max * middle));
        const y = max > 1 ? (top * (zoom - 1)) / (max - 1) : 0;
        const x = width * 0.98 * (1 - zoom);
        // The camera tilts too, and goes closer so that the corners stay filled.
        const tilt = (TILT * Math.PI * Math.min(1, zoom > 1 ? (zoom - 1) / (max - 1) : 0)) / 180;
        const fill =
          Math.cos(tilt) + Math.max(width / height, height / width) * Math.sin(tilt);
        const center = `${width / 2}px, ${height / 2}px`;
        const back = `${-width / 2}px, ${-height / 2}px`;
        stage.style.transition = "none";
        stage.style.transform =
          zoom > 1
            ? `translate(${center}) rotate(${-tilt}rad) scale(${fill}) translate(${back}) translate(${x}px, ${y}px) scale(${zoom})`
            : "";
      }

      const move = (el: HTMLElement, x: number) => {
        el.style.transform = `translate3d(${x}px, 0, 0)`;
      };
      const draw = (roots: HTMLElement[], kind: RaceView) => {
        const all = (selector: string) =>
          roots.flatMap((root) => [...root.querySelectorAll<HTMLElement>(selector)]);
        const moving = all("[data-runner]");
        const widths = moving.map((el) => el.offsetWidth);
        const deer = parseFloat(getComputedStyle(moving[0].querySelector("svg")!).width);
        const view = followRace(
          kind,
          { width: roots[0].offsetWidth, widest: Math.max(...widths), deer },
          moving.map((el) => runners[Number(el.dataset.runner)]),
          t
        );
        moving.forEach((el, i) => move(el, view.noses[i] - widths[i]));
        all("[data-start]").forEach((el) => move(el, view.startLine));
        // A little early, so that the winner's nose ends up past the line.
        all("[data-line]").forEach((el) => move(el, view.finishLine - 4));
        all("[data-scroll]").forEach((el) => {
          // Not the bounding box, which grows with the zoom.
          const tile = parseFloat(getComputedStyle(el).height) * TILE;
          move(el, -((view.camera * Number(el.dataset.scroll)) % tile || 0));
        });
      };
      draw([lanes], isCompact ? "narrow" : "wide");
      const halves = [...(finale.current?.querySelectorAll<HTMLElement>("[data-half]") ?? [])];
      if (halves.length > 0) draw(halves, "split");
    };
    place.current();
  }, [runners, isCompact, isSplit]);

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
        // Legs and snow slow down too, but not the effects that start now.
        layers
          .flatMap((el) => el.getAnimations({ subtree: true }))
          .forEach((a) => a.updatePlaybackRate(0.35));
        layers.forEach((el) => el.classList.add(styles.duel));
      }
      if (progress.current < 1) {
        frame = requestAnimationFrame(step);
        return;
      }
      layers.forEach((el) => {
        el.classList.remove(styles.running);
        el.classList.add(styles.won);
      });
      // A jolt as the winner crosses the line.
      const picture = finale.current?.querySelector("[data-split]") ?? stage;
      picture?.animate(
        { translate: ["0 0", "-0.8% 0.6%", "0.6% -0.5%", "-0.3% 0.2%", "0 0"] },
        { duration: 350 }
      );
    };
    const timer = setTimeout(() => {
      isZooming.current = true;
      layers.forEach((el) => el.classList.add(styles.running));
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
      layers.forEach((el) => el.classList.remove(styles.running, styles.duel, styles.won));
    };
  }, [isSpinning, isOver, roundId, spinMs, startDelayMs, isCompact]);

  const overlay = isSpinning && (
    <div ref={finale} className="contents">
      <Finale
        winner={categories.find((c) => c.id === winnerId)}
        split={isSplit ? duel : undefined}
        isFullScreen={!isCompact}
      />
    </div>
  );

  return (
    <>
      <div ref={track} className={clsx(styles.track, isCompact && styles.compact)}>
        <TrackContent runners={lanes} hasHills={isCompact} winnerId={isOver ? winnerId : undefined} />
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
