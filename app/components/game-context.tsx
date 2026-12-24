"use client";

import { createContext, useContext } from "react";
import type { GameSession } from "@/lib/game-types";

const GameSessionContext = createContext<GameSession | null>(null);

export const GameSessionProvider = GameSessionContext.Provider;

export function useGameSession(): GameSession {
  const session = useContext(GameSessionContext);
  if (!session) throw new Error("useGameSession needs a GameSessionProvider");
  return session;
}
