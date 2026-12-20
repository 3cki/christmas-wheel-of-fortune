import { useCallback } from "react";
import { useGameStore } from "@/app/state/game-store";
import type { GameQuestion } from "@/lib/game-types";

/** Picks random questions without repeats until a category's pool runs out. */
export function useQuestionSelection(questions: GameQuestion[]) {
  const currentQuestion = useGameStore((s) => s.currentQuestion);
  const setCurrentQuestion = useGameStore((s) => s.setCurrentQuestion);
  const markQuestionUsed = useGameStore((s) => s.markQuestionUsed);

  const selectRandomQuestion = useCallback((): GameQuestion | null => {
    if (questions.length === 0) return null;

    const { usedQuestionIds, currentQuestion: current } = useGameStore.getState();
    const currentId = current?.id ?? null;

    let pool = questions.filter(
      (q) => !usedQuestionIds.includes(q.id) && q.id !== currentId
    );
    // Pool exhausted: start over, but still avoid showing the same one twice.
    if (pool.length === 0) pool = questions.filter((q) => q.id !== currentId);
    if (pool.length === 0) pool = questions;

    const selected = pool[Math.floor(Math.random() * pool.length)];
    setCurrentQuestion(selected);
    markQuestionUsed(selected.id);
    return selected;
  }, [questions, setCurrentQuestion, markQuestionUsed]);

  return { currentQuestion, selectRandomQuestion };
}
