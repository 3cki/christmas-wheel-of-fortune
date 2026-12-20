import { create } from "zustand";
import type { GameQuestion, WheelSlice } from "@/lib/game-types";

// In-memory spin and question state for the current game screen.
// Participants live in the database (see app/components/table.tsx).
interface GameState {
  isSpinning: boolean;
  selectedSlice: WheelSlice | null;
  currentQuestion: GameQuestion | null;
  usedQuestionIds: string[];

  startSpin: () => void;
  endSpin: (slice: WheelSlice) => void;
  setCurrentQuestion: (question: GameQuestion) => void;
  markQuestionUsed: (questionId: string) => void;
  reset: () => void;
}

export const useGameStore = create<GameState>()((set) => ({
  isSpinning: false,
  selectedSlice: null,
  currentQuestion: null,
  usedQuestionIds: [],

  startSpin: () => set({ isSpinning: true }),
  endSpin: (slice) => set({ isSpinning: false, selectedSlice: slice }),
  setCurrentQuestion: (question) => set({ currentQuestion: question }),
  markQuestionUsed: (questionId) =>
    set((state) => ({ usedQuestionIds: [...state.usedQuestionIds, questionId] })),
  reset: () =>
    set({ isSpinning: false, selectedSlice: null, currentQuestion: null, usedQuestionIds: [] }),
}));
