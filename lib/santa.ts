import { z } from "zod";

// The present rounds ("Bescherung"): which presents were brought, whose turn
// it is and who may win. Pure functions, used by the server to change the
// state and by the screens to show it.

const presentSchema = z.object({
  id: z.string(),
  /** The number on the sticker. */
  number: z.number().int(),
  giverId: z.string().nullable(),
  /** Set for presents with a name on: they are delivered, never won. */
  recipientId: z.string().nullable(),
  /** Who got it in the end, and as which handout of the evening (from 1). */
  receiverId: z.string().nullable().default(null),
  handout: z.number().int().default(0),
});
export type Present = z.infer<typeof presentSchema>;

export const santaSchema = z.object({
  presents: z.array(presentSchema).default([]),
  /**
   * setup: checking presents in. present: `currentId` is up, to be spun for or
   * delivered. award: its challenge is over, who won? result: it was won.
   * done: nothing left.
   */
  phase: z.enum(["setup", "present", "award", "result", "done"]).default("setup"),
  currentId: z.string().nullable().default(null),
});
export type SantaState = z.infer<typeof santaSchema>;

export const MAX_PRESENTS = 300;

const isOpen = (p: Present) => p.handout === 0;
const isForWheel = (p: Present) => p.recipientId === null;

export function currentPresent(santa: SantaState): Present | null {
  return santa.presents.find((p) => p.id === santa.currentId) ?? null;
}

export function lastHandout(presents: Present[]): Present | null {
  return presents.reduce<Present | null>(
    (last, p) => (p.handout > (last?.handout ?? 0) ? p : last),
    null
  );
}

export function nextNumber(presents: Present[]): number {
  return Math.max(0, ...presents.map((p) => p.number)) + 1;
}

export function isInvolved(presents: Present[], personId: string): boolean {
  return presents.some((p) =>
    [p.giverId, p.recipientId, p.receiverId].includes(personId)
  );
}

/** Brought at least one present without a name, so takes part in the rounds. */
export function isPlayer(presents: Present[], personId: string): boolean {
  return presents.some((p) => isForWheel(p) && p.giverId === personId);
}

/** Everyone can win as many presents as they brought without a name. */
export function winsLeft(presents: Present[], personId: string): number {
  const wheel = presents.filter(isForWheel);
  const brought = wheel.filter((p) => p.giverId === personId).length;
  const won = wheel.filter((p) => !isOpen(p) && p.receiverId === personId).length;
  return Math.max(0, brought - won);
}

/**
 * Who can win this present: players with a win left, never the giver. If there
 * are none (someone brought more than half of all presents), it is an open
 * round for all other players, whatever they have won already.
 */
export function contenders(
  presents: Present[],
  present: Present,
  people: string[]
): { ids: string[]; isOpenRound: boolean } {
  const others = people.filter((id) => id !== present.giverId);
  const players = others.filter((id) => isPlayer(presents, id));
  const withWins = players.filter((id) => winsLeft(presents, id) > 0);
  if (withWins.length) return { ids: withWins, isOpenRound: false };
  const ids = [players, others, people].find((list) => list.length > 0) ?? [];
  return { ids, isOpenRound: true };
}

function randomOf<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * A random present, unless that could leave someone at the end with nothing to
 * win but their own present. That happens once a person's wins left plus their
 * own presents left exceed the presents left, so whoever reaches that limit
 * has their present drawn next.
 */
function pickForWheel(presents: Present[], open: Present[]): Present {
  const urgent = open.filter(({ giverId }) => {
    if (giverId === null) return false;
    const own = open.filter((p) => p.giverId === giverId).length;
    return winsLeft(presents, giverId) + own >= open.length;
  });
  return randomOf(urgent.length ? urgent : open);
}

/** The person with the most deliveries to come, but not twice in a row. */
function pickDelivery(presents: Present[], open: Present[]): Present {
  const lastId = lastHandout(presents.filter((p) => !isForWheel(p)))?.recipientId;
  const others = open.filter((p) => p.recipientId !== lastId);
  const pool = others.length ? others : open;
  const waiting = (p: Present) => open.filter((o) => o.recipientId === p.recipientId).length;
  const most = Math.max(...pool.map(waiting));
  return randomOf(pool.filter((p) => waiting(p) === most));
}

/** The next present, with the deliveries spread evenly between the rounds. */
export function pickNext(presents: Present[]): Present | null {
  const wheel = presents.filter(isForWheel);
  const deliveries = presents.filter((p) => !isForWheel(p));
  const openWheel = wheel.filter(isOpen);
  const openDeliveries = deliveries.filter(isOpen);
  if (!openWheel.length && !openDeliveries.length) return null;
  if (!openDeliveries.length) return pickForWheel(presents, openWheel);
  if (!openWheel.length) return pickDelivery(presents, openDeliveries);

  const progress = (all: Present[], open: Present[]) =>
    (all.length - open.length + 0.5) / all.length;
  return progress(deliveries, openDeliveries) < progress(wheel, openWheel)
    ? pickDelivery(presents, openDeliveries)
    : pickForWheel(presents, openWheel);
}

// ---------- Changes. Each returns null if it doesn't fit the state. ----------

export interface SantaChange {
  santa: SantaState;
  /** Gift counts to change along with it, by participant. */
  gifts?: Record<string, number>;
}

function moveOn(santa: SantaState): SantaState {
  const next = pickNext(santa.presents);
  return next
    ? { ...santa, phase: "present", currentId: next.id }
    : { ...santa, phase: "done", currentId: null };
}

export function addPresent(
  santa: SantaState,
  input: Pick<Present, "id" | "number" | "giverId" | "recipientId">,
  people: string[]
): SantaChange | null {
  const { presents } = santa;
  if (presents.length >= MAX_PRESENTS || presents.some((p) => p.id === input.id)) return null;
  // A present for the wheel needs its giver, who must not win it.
  if (input.giverId === null && input.recipientId === null) return null;
  const known = (id: string | null) => id === null || people.includes(id);
  if (!known(input.giverId) || !known(input.recipientId)) return null;
  const isTaken = presents.some((p) => p.number === input.number);
  const present: Present = {
    id: input.id,
    giverId: input.giverId,
    recipientId: input.recipientId,
    number: isTaken ? nextNumber(presents) : input.number,
    receiverId: null,
    handout: 0,
  };
  return { santa: { ...santa, presents: [...presents, present] } };
}

export function removePresent(santa: SantaState, id: string): SantaChange | null {
  const present = santa.presents.find((p) => p.id === id);
  if (!present || !isOpen(present)) return null;
  const next = { ...santa, presents: santa.presents.filter((p) => p.id !== id) };
  return { santa: santa.currentId === id ? moveOn(next) : next };
}

export function start(santa: SantaState): SantaChange | null {
  if (santa.phase !== "setup" || santa.presents.length === 0) return null;
  return { santa: moveOn(santa) };
}

function handOut(santa: SantaState, present: Present, receiverId: string): Required<SantaChange> {
  const handout = (lastHandout(santa.presents)?.handout ?? 0) + 1;
  return {
    santa: {
      ...santa,
      presents: santa.presents.map((p) =>
        p.id === present.id ? { ...p, receiverId, handout } : p
      ),
    },
    gifts: { [receiverId]: 1 },
  };
}

/** The winner of the current present, or null to spin for it again. */
export function award(
  santa: SantaState,
  presentId: string,
  winnerId: string | null,
  people: string[]
): SantaChange | null {
  const present = currentPresent(santa);
  if (!present || present.id !== presentId || !isForWheel(present)) return null;
  if (winnerId === null) {
    return santa.phase === "award" ? { santa: { ...santa, phase: "present" } } : null;
  }
  const { ids } = contenders(santa.presents, present, people);
  // With one contender left there is nothing to play for: no spin needed.
  const isDue = santa.phase === "award" || (santa.phase === "present" && ids.length === 1);
  if (!isDue || !ids.includes(winnerId)) return null;
  const { santa: next, gifts } = handOut(santa, present, winnerId);
  return { santa: { ...next, phase: "result" }, gifts };
}

export function deliver(santa: SantaState, presentId: string): SantaChange | null {
  const present = currentPresent(santa);
  if (santa.phase !== "present" || !present?.recipientId || present.id !== presentId) return null;
  const { santa: next, gifts } = handOut(santa, present, present.recipientId);
  return { santa: moveOn(next), gifts };
}

/** On to the next present, after a win or when presents came in late. */
export function advance(santa: SantaState): SantaChange | null {
  const isResting = santa.phase === "result" || santa.phase === "done";
  return isResting ? { santa: moveOn(santa) } : null;
}

/** Takes the last handout back; its present is up again. */
export function undo(santa: SantaState, presentId: string): SantaChange | null {
  const present = lastHandout(santa.presents);
  if (!present || present.id !== presentId || santa.phase === "setup") return null;
  return {
    santa: {
      presents: santa.presents.map((p) =>
        p.id === present.id ? { ...p, receiverId: null, handout: 0 } : p
      ),
      phase: isForWheel(present) ? "award" : "present",
      currentId: present.id,
    },
    gifts: present.receiverId ? { [present.receiverId]: -1 } : {},
  };
}

/** Back to the check-in, with all presents unopened again. */
export function reset(santa: SantaState): SantaChange {
  const gifts: Record<string, number> = {};
  for (const { receiverId } of santa.presents) {
    if (receiverId) gifts[receiverId] = (gifts[receiverId] ?? 0) - 1;
  }
  return {
    santa: {
      presents: santa.presents.map((p) => ({ ...p, receiverId: null, handout: 0 })),
      phase: "setup",
      currentId: null,
    },
    gifts,
  };
}
