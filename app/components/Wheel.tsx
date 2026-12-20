"use client";

import styles from "./Wheel.module.css";
import type { WheelSlice as WheelSliceData } from "@/lib/game-types";
import { useWheelSpin } from "@/app/hooks/use-wheel-spin";
import { useGameSession } from "./game-context";

const TRANSITION_TIMING = "cubic-bezier(0.2, -0.17, 0, 1.03)";

// Sub-component for wheel slices
function WheelSlice({
  slice,
  index,
  totalSlices,
}: {
  slice: WheelSliceData;
  index: number;
  totalSlices: number;
}) {
  const sliceAngle = 360 / totalSlices;
  const rotation = index * sliceAngle;

  // Calculate clip-path polygon for a wedge
  // Using half the slice angle to calculate the y-offset from center
  const halfAngleRad = ((sliceAngle / 2) * Math.PI) / 180;
  const yOffset = 50 * Math.tan(halfAngleRad);
  const topY = 50 - yOffset - 1; // small overlap to avoid gaps
  const bottomY = 50 + yOffset + 1;
  // A wedge of 180° or more can't be a triangle: use the left half, or all of it.
  const clipPath =
    totalSlices === 1
      ? "none"
      : totalSlices === 2
        ? "polygon(0% -1%, 50% -1%, 50% 101%, 0% 101%)"
        : `polygon(0% ${topY}%, 50% 50%, 0% ${bottomY}%)`;

  return (
    <div className="text-xl font-bold tracking-wide">
      {/* Background slice */}
      <div
        className={styles.sector}
        style={{
          zIndex: -1,
          transform: `rotate(${rotation + 90}deg)`,
          clipPath,
          borderRadius: "50%",
          backgroundColor: slice.color,
        }}
      />
      {/* Label */}
      <div
        className={styles.sector}
        style={{
          transform: `rotate(${rotation}deg)`,
        }}
      >
        <p className={styles.bonusSector}>{slice.label}</p>
      </div>
    </div>
  );
}

export default function Wheel({ slices }: { slices: WheelSliceData[] }) {
  const { settings } = useGameSession();
  const { angle, spin, isSpinning } = useWheelSpin(slices, settings.spinDurationMs);

  return (
    <div className="w-3/5">
      <div className={styles.container}>
        <div className={styles.arrow} />
        <button
          className={`${styles.middlebutton} text-5xl cursor-pointer`}
          onClick={spin}
          disabled={isSpinning}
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
            transition: `transform ${settings.spinDurationMs}ms ${TRANSITION_TIMING}`,
          }}
        >
          {slices.map((slice, index) => (
            <WheelSlice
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
