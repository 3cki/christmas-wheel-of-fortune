"use client";

import { rankGuesses } from "@/lib/geo";
import type { LiveGeo } from "@/lib/live";
import { guessColor } from "./geo-maps";
import { useLiveGame } from "./live-game";
import { formatDistance } from "./place-inputs";

export function useNameOf(): (participantId: string) => string {
  const { participants } = useLiveGame();
  return (id) => participants.find((p) => p.id === id)?.name ?? "Unbekannt";
}

/** All guesses, the closest one first. */
export function GeoRanking({ geo, className = "" }: { geo: LiveGeo; className?: string }) {
  const nameOf = useNameOf();
  if (geo.guesses.length === 0) {
    return <p className={`text-default-500 ${className}`}>Niemand hat getippt.</p>;
  }
  return (
    <ol className={`flex w-full flex-col gap-2 text-left ${className}`}>
      {rankGuesses(geo).map((guess, i) => (
        <li
          key={guess.participantId}
          className={`flex items-center gap-3 rounded-xl px-4 py-2 ${
            i === 0 ? "bg-primary font-bold text-primary-foreground" : "bg-default/60 text-default-foreground"
          }`}
        >
          <span
            aria-hidden
            className="h-5 w-5 shrink-0 rounded-full border-2 border-white"
            style={{ backgroundColor: guessColor(geo, guess.participantId) }}
          />
          <span className="min-w-0 flex-1 truncate">
            {i === 0 && "🏆 "}
            {nameOf(guess.participantId)}
          </span>
          <span className="shrink-0">{formatDistance(guess.distance)}</span>
        </li>
      ))}
    </ol>
  );
}
