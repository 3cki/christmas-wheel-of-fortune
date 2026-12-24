// How the reindeer run. Everything follows from the round's id, so a reload
// shows the same race.

export interface Runner {
  /** Share of the track covered when the winner crosses the line. */
  finish: number;
  /** Strength of the two waves that make a runner speed up and tire. */
  early: number;
  late: number;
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

export function planRace(ids: string[], winnerId: string, seed: string): Runner[] {
  const random = randomFrom(seed);
  return ids.map((id) => {
    const finish = 0.8 + random() * 0.16;
    return {
      finish: id === winnerId ? 1 : finish,
      early: random() * 1.1 - 0.55,
      late: random() * 0.7 - 0.35,
    };
  });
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
