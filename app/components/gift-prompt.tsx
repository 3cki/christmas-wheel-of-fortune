"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import type { LiveRound } from "@/lib/live";
import { PRESENT_COLOR, cardColor } from "@/lib/card-color";
import { rankGuesses } from "@/lib/geo";
import { useLiveGame } from "./live-game";

/**
 * On the phone after a round without a checked-in present: who got one? A tap
 * counts it at once, a second tap takes it back.
 */
export function GiftPrompt({ round }: { round: LiveRound }) {
  const { participants, send, pending } = useLiveGame();
  const [given, setGiven] = useState<string[]>([]);
  // After a "geo" round the closest guess stands out. The host still decides.
  const closestId = rankGuesses(round.geo).at(0)?.participantId;

  const toggle = (id: string) => {
    const isGiven = given.includes(id);
    setGiven(isGiven ? given.filter((other) => other !== id) : [...given, id]);
    send({ type: "changeGifts", id, delta: isGiven ? -1 : 1 });
  };

  return (
    <div
      className="on-color flex h-full flex-col overflow-hidden rounded-3xl border-4 border-white shadow-xl"
      style={{ backgroundColor: cardColor(PRESENT_COLOR) }}
    >
      <h1 className="shrink-0 px-4 pt-3 text-2xl font-extrabold">Geschenk für wen?</h1>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <div className="grid grid-cols-2 gap-2">
          {participants.map((p) => {
            const isGiven = given.includes(p.id);
            return (
              <Button
                key={p.id}
                color={isGiven ? "default" : "primary"}
                className="h-14 justify-between text-lg font-semibold"
                aria-pressed={isGiven}
                onPress={() => toggle(p.id)}
              >
                <span className="truncate">
                  {isGiven ? "✓ " : p.id === closestId && "📍 "}
                  {p.name}
                </span>
                <span className="shrink-0 text-base font-normal">🎁 {p.gifts}</span>
              </Button>
            );
          })}
        </div>
      </div>
      <div className="flex shrink-0 p-3">
        <Button
          color={given.length > 0 ? "primary" : "default"}
          className="h-14 flex-1 text-base font-semibold"
          isLoading={pending === "giftsDone"}
          isDisabled={pending !== null}
          onPress={() => send({ type: "giftsDone", roundId: round.id })}
        >
          {given.length > 0 ? "Weiter" : "Niemand"}
        </Button>
      </div>
    </div>
  );
}
