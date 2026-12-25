import {
  currentPresent,
  lastHandout,
  leftForAll,
  numberOf,
  type Present,
  type SantaState,
  stackOf,
} from "@/lib/santa";
import { useLiveGame } from "@/app/components/live-game";

/** A step of the present rounds that needs a card, rather than the race. */
export type SantaView =
  /** Someone's whole stack; `present` is the first of it. */
  | { step: "delivery"; present: Present; stack: Present[] }
  | { step: "award"; present: Present }
  | { step: "result"; present: Present };

function viewOf(santa: SantaState, current: Present | null): SantaView | null {
  if (!current) return null;
  if (santa.phase === "award" && current.recipientId) {
    return { step: "delivery", present: current, stack: stackOf(santa.presents, current) };
  }
  if (santa.phase === "award" || santa.phase === "result") {
    return { step: santa.phase, present: current };
  }
  return null;
}

/** The present rounds as the screens need them. */
export function useSanta() {
  const { state, participants } = useLiveGame();
  const { santa } = state;
  const isRunning = santa.phase !== "setup";
  const current = isRunning ? currentPresent(santa) : null;
  const nameOf = (id: string | null) =>
    participants.find((p) => p.id === id)?.name ?? "Unbekannt";

  return {
    ...santa,
    isRunning,
    current,
    view: viewOf(santa, current),
    last: lastHandout(santa.presents),
    /** The presents with the current person's name on, null if anyone can win. */
    stack: current?.recipientId ? stackOf(santa.presents, current) : null,
    /** Presents without a name still to be won, the current one included. */
    leftForAll: leftForAll(santa.presents),
    /** All presents still to be handed out. */
    remaining: santa.presents.filter((p) => p.handout === 0).length,
    nameOf,
    numberOf: (p: Present) => numberOf(santa.presents, p),
    /** "Nr. 3 für Anna" or "Stapel für Oma". */
    handoutLabel: (p: Present) =>
      `${p.recipientId ? "Stapel" : `Nr. ${numberOf(santa.presents, p)}`} für ${nameOf(p.receiverId)}`,
  };
}

export function countLabel(count: number): string {
  return `${count} ${count === 1 ? "Geschenk" : "Geschenke"}`;
}
