import { z } from "zod";

// The present rounds ("Bescherung"): first the presents without a name, which
// everyone can win, then the ones with a name on, a whole stack per person.
// Pure functions, used by the server to change the state and by the screens to
// show it.

const presentSchema = z.object({
  id: z.string(),
  /** Who brought it, if known. Only for presents with a name on. */
  giverId: z.string().nullable(),
  /** Set for presents with a name on: they can't be won, that person gets them. */
  recipientId: z.string().nullable(),
  /** Who got it in the end, and in which handout (from 1). A stack shares one. */
  receiverId: z.string().nullable().default(null),
  handout: z.number().int().default(0),
});
export type Present = z.infer<typeof presentSchema>;

export const santaSchema = z.object({
  presents: z.array(presentSchema).default([]),
  /**
   * setup: checking presents in. present: `currentId` is up, to be spun for. If
   * it has a name on, that person's whole stack is up. award: the challenge is
   * over, who won, or hand over the stack. result: it was won. done: nothing left.
   */
  phase: z.enum(["setup", "present", "award", "result", "done"]).default("setup"),
  currentId: z.string().nullable().default(null),
});
export type SantaState = z.infer<typeof santaSchema>;

export const MAX_PRESENTS = 300;

const isOpen = (p: Present) => p.handout === 0;
export const isForAll = (p: Present) => p.recipientId === null;

export function currentPresent(santa: SantaState): Present | null {
  return santa.presents.find((p) => p.id === santa.currentId) ?? null;
}

export function lastHandout(presents: Present[]): Present | null {
  return presents.reduce<Present | null>(
    (last, p) => (p.handout > (last?.handout ?? 0) ? p : last),
    null
  );
}

/**
 * Presents without a name are only counted, so their number is the order they
 * are handed out in: 1 for the first one, and so on.
 */
export function numberOf(presents: Present[], present: Present): number {
  const earlier = presents.filter(
    (p) => isForAll(p) && !isOpen(p) && (isOpen(present) || p.handout < present.handout)
  );
  return earlier.length + 1;
}

export function isInvolved(presents: Present[], personId: string): boolean {
  return presents.some((p) =>
    [p.giverId, p.recipientId, p.receiverId].includes(personId)
  );
}

/** How many presents without a name are left, the current one included. */
export function leftForAll(presents: Present[]): number {
  return presents.filter((p) => isForAll(p) && isOpen(p)).length;
}

/** Everything still to be handed out to the person this present is for. */
export function stackOf(presents: Present[], { recipientId }: Present): Present[] {
  return presents.filter((p) => isOpen(p) && p.recipientId === recipientId);
}

/** The presents without a name first, then one person's stack after the other. */
function pickNext(presents: Present[]): Present | null {
  const open = presents.filter(isOpen);
  return open.find(isForAll) ?? open.at(0) ?? null;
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

/** Sets how many presents without a name there are, the ones handed out included. */
export function setCount(santa: SantaState, count: number): SantaChange | null {
  const { presents } = santa;
  const missing = count - presents.filter(isForAll).length;
  if (missing === 0) return null;
  if (missing > 0) {
    const room = Math.max(0, MAX_PRESENTS - presents.length);
    const added = Array.from({ length: Math.min(missing, room) }, () => ({
      id: crypto.randomUUID(),
      giverId: null,
      recipientId: null,
      receiverId: null,
      handout: 0,
    }));
    return { santa: { ...santa, presents: [...presents, ...added] } };
  }
  // The current one goes last, and stays if it has just been played for.
  const isCurrent = (p: Present) => p.id === santa.currentId;
  const removable = presents
    .filter((p) => isForAll(p) && isOpen(p) && !(isCurrent(p) && santa.phase === "award"))
    .sort((a, b) => Number(isCurrent(a)) - Number(isCurrent(b)));
  const removed = removable.slice(0, -missing);
  const next = { ...santa, presents: presents.filter((p) => !removed.includes(p)) };
  return { santa: removed.some(isCurrent) ? moveOn(next) : next };
}

/** Adds a present with a name on. */
export function addPresent(
  santa: SantaState,
  { id, giverId, recipientId }: { id: string; giverId: string | null; recipientId: string },
  people: string[]
): SantaChange | null {
  const { presents } = santa;
  if (presents.length >= MAX_PRESENTS || presents.some((p) => p.id === id)) return null;
  if (!people.includes(recipientId)) return null;
  if (giverId !== null && !people.includes(giverId)) return null;
  const present: Present = { id, giverId, recipientId, receiverId: null, handout: 0 };
  return { santa: { ...santa, presents: [...presents, present] } };
}

/** Takes a present with a name on off the list. */
export function removePresent(santa: SantaState, id: string): SantaChange | null {
  const present = santa.presents.find((p) => p.id === id);
  if (!present || !isOpen(present) || isForAll(present)) return null;
  const next = { ...santa, presents: santa.presents.filter((p) => p.id !== id) };
  if (santa.currentId !== id) return { santa: next };
  // The rest of a stack stays up.
  const rest = stackOf(next.presents, present).at(0);
  return { santa: rest ? { ...next, currentId: rest.id } : moveOn(next) };
}

export function start(santa: SantaState): SantaChange | null {
  if (santa.phase !== "setup" || santa.presents.length === 0) return null;
  return { santa: moveOn(santa) };
}

function handOut(santa: SantaState, handed: Present[], receiverId: string): Required<SantaChange> {
  const handout = (lastHandout(santa.presents)?.handout ?? 0) + 1;
  return {
    santa: {
      ...santa,
      presents: santa.presents.map((p) =>
        handed.includes(p) ? { ...p, receiverId, handout } : p
      ),
    },
    gifts: { [receiverId]: handed.length },
  };
}

/** The winner of the current present, or null for another challenge. */
export function award(
  santa: SantaState,
  presentId: string,
  winnerId: string | null,
  people: string[]
): SantaChange | null {
  const present = currentPresent(santa);
  if (santa.phase !== "award" || present?.id !== presentId) return null;
  if (winnerId === null) return { santa: { ...santa, phase: "present" } };
  if (!isForAll(present) || !people.includes(winnerId)) return null;
  const { santa: next, gifts } = handOut(santa, [present], winnerId);
  return { santa: { ...next, phase: "result" }, gifts };
}

/** Hands over the whole stack, after its challenge or without one. */
export function deliver(santa: SantaState, presentId: string): SantaChange | null {
  const present = currentPresent(santa);
  const isDue = santa.phase === "present" || santa.phase === "award";
  if (!isDue || !present?.recipientId || present.id !== presentId) return null;
  const stack = stackOf(santa.presents, present);
  const { santa: next, gifts } = handOut(santa, stack, present.recipientId);
  return { santa: moveOn(next), gifts };
}

/** On to the next present, after a win or when presents came in late. */
export function advance(santa: SantaState): SantaChange | null {
  const isResting = santa.phase === "result" || santa.phase === "done";
  return isResting ? { santa: moveOn(santa) } : null;
}

/** Takes the last handout back; its present or stack is up again. */
export function undo(santa: SantaState, presentId: string): SantaChange | null {
  const present = lastHandout(santa.presents);
  if (!present || present.id !== presentId || santa.phase === "setup") return null;
  const taken = santa.presents.filter((p) => p.handout === present.handout);
  return {
    santa: {
      presents: santa.presents.map((p) =>
        taken.includes(p) ? { ...p, receiverId: null, handout: 0 } : p
      ),
      phase: "award",
      currentId: present.id,
    },
    gifts: present.receiverId ? { [present.receiverId]: -taken.length } : {},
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
