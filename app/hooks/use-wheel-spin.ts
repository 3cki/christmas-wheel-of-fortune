import { useState, useCallback } from "react";
import type { WheelSlice } from "@/lib/game-types";
import { useGameStore } from "@/app/state/game-store";

const MIN_SPIN_DEGREES = 360;

export function useWheelSpin(slices: WheelSlice[], spinDurationMs: number) {
  const [angle, setAngle] = useState(0);
  const { isSpinning, startSpin, endSpin } = useGameStore();

  const spin = useCallback(() => {
    if (isSpinning || slices.length === 0) return;

    startSpin();

    const sliceCount = slices.length;
    const anglePerSlice = 360 / sliceCount;
    const offset = anglePerSlice / 2;

    const randomAngle =
      Math.floor(Math.random() * sliceCount) * anglePerSlice + MIN_SPIN_DEGREES;
    const newAngle = angle + randomAngle;
    setAngle(newAngle);

    // Calculate selected slice based on final angle
    const normalizedDegrees = Math.abs(Math.round((newAngle + offset) % 360));
    const selectedIndex =
      (sliceCount - Math.floor(normalizedDegrees / anglePerSlice)) % sliceCount;
    const selectedSlice = slices[selectedIndex];

    setTimeout(() => {
      endSpin(selectedSlice);
    }, spinDurationMs);
  }, [angle, isSpinning, startSpin, endSpin, slices, spinDurationMs]);

  return { angle, spin, isSpinning };
}
