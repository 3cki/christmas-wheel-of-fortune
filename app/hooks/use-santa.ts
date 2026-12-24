import {
  contenders,
  currentPresent,
  lastHandout,
  type Present,
  type SantaState,
} from "@/lib/santa";
import { useLiveGame } from "@/app/components/live-game";

/** A step of the present rounds that needs a card, rather than the wheel. */
export type SantaView =
  | { step: "delivery"; present: Present }
  | { step: "award"; present: Present }
  | { step: "result"; present: Present };

function viewOf(santa: SantaState, current: Present | null): SantaView | null {
  if (!current) return null;
  if (santa.phase === "present" && current.recipientId) {
    return { step: "delivery", present: current };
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
  const { ids, isOpenRound } = current
    ? contenders(
        santa.presents,
        current,
        participants.map((p) => p.id)
      )
    : { ids: [], isOpenRound: false };

  return {
    ...santa,
    isRunning,
    current,
    view: viewOf(santa, current),
    last: lastHandout(santa.presents),
    /** How many are still to be handed out, the current one included. */
    remaining: santa.presents.filter((p) => p.handout === 0).length,
    contenders: participants.filter((p) => ids.includes(p.id)),
    isOpenRound,
    nameOf: (id: string | null) => participants.find((p) => p.id === id)?.name ?? "Unbekannt",
  };
}
