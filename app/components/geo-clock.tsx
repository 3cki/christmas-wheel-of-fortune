/** The time left to guess, as m:ss. Pulses for the last seconds. */
export function GeoClock({ left, className = "" }: { left: number | null; className?: string }) {
  if (left === null) return null;
  const seconds = Math.max(0, left);
  return (
    <span
      role="timer"
      className={`font-bold tabular-nums ${left <= 15 ? "animate-pulse" : ""} ${className}`}
    >
      {left <= 0
        ? "Zeit um!"
        : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`}
    </span>
  );
}
