import type { GameCategory, GameQuestion } from "@/lib/game-types";
import type { LiveRound } from "@/lib/live";
import { useGameSession } from "@/app/components/game-context";
import { useLiveGame } from "@/app/components/live-game";

export interface RoundView {
  round: LiveRound;
  category: GameCategory;
  question: GameQuestion | null;
  /** Nothing to draw: the description is the whole challenge. */
  isInstructionOnly: boolean;
}

/** The open round once the tree's light has stopped, or null. */
export function useRound(): RoundView | null {
  const session = useGameSession();
  const { state, isSpinning } = useLiveGame();
  const { round } = state;
  if (!round?.open || isSpinning) return null;

  const category = session.categories.find((c) => c.id === round.categoryId);
  if (!category) return null;

  const isQuestion = category.kind === "photo" || category.kind === "question";
  return {
    round,
    category,
    question: session.questions.find((q) => q.id === round.questionId) ?? null,
    isInstructionOnly:
      category.kind === "instruction" ||
      (isQuestion && !session.questions.some((q) => q.categoryId === category.id)),
  };
}
