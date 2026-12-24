import { useState } from "react";
import type { CategoryKind } from "@/lib/game-types";
import { useLiveGame } from "@/app/components/live-game";
import type { RoundView } from "./use-round";

/** Guests enter something themselves here, so a stray tap is likely. */
const HANDS_ON_KINDS: CategoryKind[] = ["geo", "distance", "draw"];

export interface CloseRound {
  /** "Fertig" was tapped, but the round is still being played. */
  isConfirming: boolean;
  /** Ends the round, or asks first if that would cut it short. */
  ask: () => void;
  close: () => void;
  cancel: () => void;
}

/** Ending a round, with a second tap while guests are still entering things. */
export function useCloseRound(view: RoundView | null): CloseRound {
  const { send } = useLiveGame();
  const [askedFor, setAskedFor] = useState<string | null>(null);
  const roundId = view?.round.id ?? null;
  const needsConfirmation =
    view !== null &&
    view.round.step === "challenge" &&
    !view.round.showAnswer &&
    HANDS_ON_KINDS.includes(view.category.kind);

  const close = () => {
    if (roundId) send({ type: "close", roundId });
  };
  return {
    isConfirming: needsConfirmation && askedFor === roundId,
    ask: () => (needsConfirmation ? setAskedFor(roundId) : close()),
    close,
    cancel: () => setAskedFor(null),
  };
}
