"use client";

import styles from "./Wheel.module.css";
import type { WheelSlice as WheelSliceData } from "@/lib/game-types";
import { useWheelAngle } from "@/app/hooks/use-wheel-angle";
import { useGameSession } from "./game-context";
import { useLiveGame } from "./live-game";

const TRANSITION_TIMING = "cubic-bezier(0.2, -0.17, 0, 1.03)";

// One label per slice; the coloured wedges are a single conic-gradient on the
// wheel (see wheelBackground), so a spin only rotates one composited layer.
function WheelLabel({
  slice,
  index,
  totalSlices,
}: {
  slice: WheelSliceData;
  index: number;
  totalSlices: number;
}) {
  return (
    <div
      className={`${styles.sector} text-xl font-bold tracking-wide`}
      style={{ transform: `rotate(${index * (360 / totalSlices)}deg)` }}
    >
      <p className={styles.bonusSector}>{slice.label}</p>
    </div>
  );
}

/** Slice i is centred at i × (360 / n) degrees, clockwise from the top. */
function wheelBackground(slices: WheelSliceData[]): string {
  const step = 360 / slices.length;
  const stops = slices
    .map((s, i) => `${s.color} ${(i * step).toFixed(3)}deg ${((i + 1) * step).toFixed(3)}deg`)
    .join(", ");
  return `conic-gradient(from ${(-step / 2).toFixed(3)}deg, ${stops})`;
}

export default function Wheel({ slices }: { slices: WheelSliceData[] }) {
  const { settings } = useGameSession();
  const { state, isSpinning, pending, send } = useLiveGame();
  const angle = useWheelAngle(slices, state.round);

  return (
    <div className="w-3/5">
      <div className={styles.container}>
        <div className={styles.arrow} />
        <button
          className={`${styles.middlebutton} text-5xl cursor-pointer`}
          onClick={() => send({ type: "spin" })}
          disabled={isSpinning || pending !== null}
          aria-label="Spin the wheel"
        >
          {settings.spinImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img alt="Drehen" src={settings.spinImageUrl} className="w-full h-full object-contain" />
          ) : (
            <span aria-hidden>🎄</span>
          )}
        </button>
        <div
          className={styles.wheel}
          style={{
            transform: `rotate(${angle}deg)`,
            backgroundImage: wheelBackground(slices),
            transition: `transform ${state.round?.spinMs ?? settings.spinDurationMs}ms ${TRANSITION_TIMING}`,
          }}
        >
          {slices.map((slice, index) => (
            <WheelLabel
              key={`${slice.categoryId}-${index}`}
              slice={slice}
              index={index}
              totalSlices={slices.length}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
