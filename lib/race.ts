// How the reindeer run. Everything follows from the round's id, so a reload
// shows the same race.

export interface Runner {
  /** Share of the track covered when the winner crosses the line. */
  finish: number;
  /** Strength of the two waves that make a runner speed up and tire. */
  early: number;
  late: number;
  /** The two who race for the win at the end. */
  duel?: "winner" | "rival";
}

/** Small seeded generator (mulberry32) over a hash of the text. */
function randomFrom(seed: string): () => number {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/**
 * The race through a camera that runs along at a steady speed, for a view too
 * narrow for the whole track. `width` is the view's, `widest` the widest
 * runner's. Returns how far the camera has moved and where the start line, the
 * finish line and a runner's nose are in the view, in pixels.
 */
export function followRace(width: number, widest: number, t: number) {
  const room = Math.max(0, width - widest);
  const length = width * 6;
  // Gaps are drawn smaller than the track, so that nobody leaves the view.
  const spread = room * 2.3;
  const start = widest;
  const middle = width - room * 0.25;
  const end = width - room * 0.15;
  /** Where the camera holds a runner of average speed. */
  const hold =
    start + (middle - start) * smooth(t / 0.25) + (end - middle) * smooth((t - 0.85) / 0.15);
  const camera = start + length * t - hold;
  return {
    camera,
    startLine: start - camera,
    finishLine: start + length - camera,
    nose: (covered: number) => hold + (covered - t) * spread,
  };
}

export function planRace(ids: string[], winnerId: string, seed: string): Runner[] {
  const random = randomFrom(seed);
  // The rival runs next to the winner, so that a close-up can show both.
  const winner = ids.indexOf(winnerId);
  const neighbours = [winner - 1, winner + 1].filter((i) => winner >= 0 && ids[i]);
  const rival = neighbours[Math.floor(random() * neighbours.length)];
  return ids.map((_, i) => {
    const finish = 0.78 + random() * 0.12;
    const early = random();
    const late = random();
    // The sum of both waves decides who is fast at the end: the winner is, and
    // passes the rival shortly before the line.
    if (i === winner) {
      const wave = 0.05 + early * 0.55;
      return { finish: 1, early: wave, late: 0.35 - wave, duel: "winner" };
    }
    if (i === rival) {
      const wave = -early * 0.6;
      return { finish: 0.97, early: wave, late: -0.3 - wave, duel: "rival" };
    }
    return { finish, early: early * 1.1 - 0.55, late: late * 0.7 - 0.35 };
  });
}

/** Share of the running time after which the slow motion starts. */
export const DUEL_AT = 0.6;

/**
 * The race's time (0 to 1) at a share of the running time: slow motion at a
 * quarter of the speed for the last third, after a short change-over.
 */
export function raceTime(p: number): number {
  const slow = 0.25;
  const ramp = 0.1;
  const x = Math.min(1, Math.max(0, p));
  const r = Math.min(Math.max(x - DUEL_AT, 0), ramp);
  const covered = (x: number, r: number) =>
    Math.min(x, DUEL_AT) + r - ((1 - slow) * r * r) / (2 * ramp) + slow * Math.max(0, x - DUEL_AT - ramp);
  return covered(x, r) / covered(1, ramp);
}

/** Zoom of the close-up at a share of the running time, up to about `max`. */
export function duelZoom(p: number, max: number): number {
  const creep = 0.92 + 0.08 * Math.min(1, Math.max(0, (p - DUEL_AT) / (1 - DUEL_AT)));
  return 1 + (max * creep - 1) * smooth((p - DUEL_AT) / 0.14);
}

/**
 * Track covered at time `t` (0 to 1). The waves vanish at both ends, and as
 * |early| + |late| stays below 1 nobody ever runs backwards.
 */
export function positionAt({ finish, early, late }: Runner, t: number): number {
  return (
    finish *
    (t +
      (early * Math.sin(2 * Math.PI * t)) / (2 * Math.PI) +
      (late * Math.sin(4 * Math.PI * t)) / (4 * Math.PI))
  );
}
