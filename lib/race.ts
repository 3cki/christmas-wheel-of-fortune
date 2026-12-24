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
  /** The rival stays by the winner from the highlight on, see `gapAt`. */
  chase?: { winner: Runner; gaps: number[] };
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

/** The two of a duel stay close, so the split screen draws their gap larger. */
export type RaceView = "wide" | "narrow" | "split";

/**
 * Where the runners in front are, 0 to 1, without a jump when the lead changes.
 * Close to the best one, and exact while everybody is level at the start.
 */
function leadAt(covered: number[], t: number): number {
  const sharp = 60;
  const best = Math.max(...covered);
  const sum = covered.reduce((all, c) => all + Math.exp(sharp * (c - best)), 0);
  return best + (Math.log(sum) / sharp) * smooth(t / 0.25);
}

/**
 * The race through a camera that runs along, `width` wide. `widest` is the
 * widest runner's width, `deer` that of a reindeer. Gaps are drawn smaller than
 * the track. On a wide view everybody stays visible; a narrow one has the same
 * gaps in reindeer lengths, so the camera follows those in front and the last
 * ones may drop out of the picture. Returns how far the camera has moved and
 * where the start line, the finish line and the noses are in the view.
 */
export function followRace(
  kind: RaceView,
  { width, widest, deer }: { width: number; widest: number; deer: number },
  runners: Runner[],
  t: number
) {
  const covered = runners.map((runner) => positionAt(runner, t));
  const room = Math.max(0, width - widest);
  const length = width * 2.2 + 1600;
  const spread = { wide: room * 2.3, narrow: deer * 27, split: deer * 13 }[kind];
  const start = widest;
  const middle = width - room * { wide: 0.25, narrow: 0.25, split: 0.4 }[kind];
  const end = width - room * 0.15;
  const anchor =
    start + (middle - start) * smooth(t / 0.25) + (end - middle) * smooth((t - 0.85) / 0.15);
  // `hold` is where the camera has a runner of average speed.
  const hold = kind === "narrow" ? anchor - (leadAt(covered, t) - t) * spread : anchor;
  const camera = start + length * t - hold;
  return {
    camera,
    startLine: start - camera,
    finishLine: start + length - camera,
    noses: covered.map((c) => hold + (c - t) * spread),
  };
}

export function planRace(ids: string[], winnerId: string, seed: string): Runner[] {
  const random = randomFrom(seed);
  const winner = ids.indexOf(winnerId);
  const others = ids.map((_, i) => i).filter((i) => winner >= 0 && i !== winner);
  const rival = others[Math.floor(random() * others.length)];
  // The sum of both waves makes the winner fast at the end.
  const wave = 0.05 + random() * 0.25;
  const first: Runner = { finish: 1, early: wave, late: 0.35 - wave, duel: "winner" };
  // Who leads is a coin toss at every point before the line, so it says nothing
  // about who wins.
  const side = () => (random() < 0.5 ? -1 : 1);
  const gaps = [
    side() * (0.008 + random() * 0.01),
    side() * (0.006 + random() * 0.008),
    side() * (0.006 + random() * 0.009),
    0.016 + random() * 0.01,
  ];
  return ids.map((_, i) => {
    const finish = 0.73 + random() * 0.1;
    const early = random();
    const late = random();
    if (i === winner) return first;
    if (i === rival) {
      return {
        finish: 0.95,
        early: early * 0.5 - 0.25,
        late: late * 0.3 - 0.15,
        duel: "rival",
        chase: { winner: first, gaps },
      };
    }
    // Weak enough waves to be behind those two from `SPOT_AT` on.
    return { finish, early: early * 0.8 - 0.4, late: late * 0.5 - 0.25 };
  });
}

/** Share of the running time after which the two of the duel are highlighted. */
export const SPOT_AT = 0.48;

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

/** How far the split screen has opened, 0 to 1. */
export function splitAt(p: number): number {
  return smooth((p - DUEL_AT) / 0.12);
}

/** Zoom of the close-up at a share of the running time, up to about `max`. */
export function duelZoom(p: number, max: number): number {
  const creep = 0.92 + 0.08 * Math.min(1, Math.max(0, (p - DUEL_AT) / (1 - DUEL_AT)));
  return 1 + (max * creep - 1) * smooth((p - DUEL_AT) / 0.14);
}

/** Shares of the running time at which the duel has its `gaps`. */
const GAPS_AT = [0.6, 0.72, 0.84, 1];

/** How far the winner is ahead of the rival at time `t`, negative if behind. */
function gapAt(gaps: number[], t: number): number {
  const times = GAPS_AT.map(raceTime);
  const next = times.findIndex((time) => t < time);
  if (next === 0) return gaps[0];
  if (next < 0) return gaps[gaps.length - 1];
  const share = (t - times[next - 1]) / (times[next] - times[next - 1]);
  return gaps[next - 1] + (gaps[next] - gaps[next - 1]) * smooth(share);
}

/**
 * Track covered at time `t` (0 to 1). The waves vanish at both ends, and as
 * |early| + |late| stays below 1 nobody ever runs backwards.
 */
export function positionAt({ finish, early, late, chase }: Runner, t: number): number {
  const own =
    finish *
    (t +
      (early * Math.sin(2 * Math.PI * t)) / (2 * Math.PI) +
      (late * Math.sin(4 * Math.PI * t)) / (4 * Math.PI));
  if (!chase) return own;
  const near = positionAt(chase.winner, t) - gapAt(chase.gaps, t);
  return own + (near - own) * smooth((t - 0.28) / 0.36);
}
