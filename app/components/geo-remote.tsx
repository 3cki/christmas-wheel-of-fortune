"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { cardColor } from "@/lib/card-color";
import { type GameParticipant, parseCategoryConfig } from "@/lib/game-types";
import type { RoundView } from "@/app/hooks/use-round";
import { useSanta } from "@/app/hooks/use-santa";
import { GuessMap, StreetView } from "./geo-maps";
import { GeoRanking } from "./geo-ranking";
import { useLiveGame } from "./live-game";
import { useGoogleMapsLoaded } from "./providers/google-maps-provider";

const BIG_BUTTON = "h-14 flex-1 text-base font-semibold";

/**
 * On the phone, which goes from hand to hand: tap your name, set a pin, pass it
 * on. Nobody sees the pins of the others before the solution.
 */
export function GeoSummary({ view }: { view: RoundView }) {
  const { participants } = useLiveGame();
  const santa = useSanta();
  const [player, setPlayer] = useState<GameParticipant | null>(null);
  const { round } = view;
  const { geo } = round;

  if (round.error) return <p className="my-auto text-lg text-danger">{round.error}</p>;
  if (!geo.spot) return <p className="my-auto text-lg">Der Fernseher sucht einen Ort...</p>;
  if (round.showAnswer) return <GeoRanking geo={geo} className="text-xl" />;
  if (player) return <GuessCard view={view} player={player} onDone={() => setPlayer(null)} />;

  // Only those who can win the present that is up.
  const players = santa.current ? santa.contenders : participants;
  if (players.length === 0) {
    return <p className="my-auto text-lg">Trage zuerst Teilnehmer ein.</p>;
  }
  return (
    <>
      <p className="text-lg">Wer tippt? Name antippen und Pin setzen.</p>
      <div className="grid w-full grid-cols-2 gap-2">
        {players.map((p) => {
          const hasGuessed = geo.guesses.some((g) => g.participantId === p.id);
          return (
            <Button
              key={p.id}
              color={hasGuessed ? "default" : "primary"}
              className="h-14 text-lg font-semibold"
              aria-label={hasGuessed ? `${p.name}, hat getippt` : p.name}
              onPress={() => setPlayer(p)}
            >
              <span className="truncate">
                {hasGuessed && "✓ "}
                {p.name}
              </span>
            </Button>
          );
        })}
      </div>
    </>
  );
}

/** Covers the round card, or the whole screen of a small phone. */
function GuessCard({
  view: { round, category },
  player,
  onDone,
}: {
  view: RoundView;
  player: GameParticipant;
  onDone: () => void;
}) {
  const isLoaded = useGoogleMapsLoaded();
  const { send } = useLiveGame();
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [isLooking, setIsLooking] = useState(false);
  const { draw, spot } = round.geo;

  return (
    <div
      className="on-color absolute inset-0 z-10 flex flex-col max-[500px]:fixed max-[500px]:z-40 max-[500px]:pt-[env(safe-area-inset-top)] max-[500px]:pb-[env(safe-area-inset-bottom)]"
      style={{ backgroundColor: cardColor(category.color) }}
    >
      <div className="flex shrink-0 items-center gap-2 py-1.5 pr-1.5 pl-4">
        <h1 className="min-w-0 flex-1 truncate text-left text-xl font-bold">Tipp von {player.name}</h1>
        <Button className="h-11 shrink-0 text-base" onPress={() => setIsLooking((v) => !v)}>
          {isLooking ? "Zur Karte" : "Umsehen"}
        </Button>
      </div>
      <div className="relative min-h-0 flex-1">
        {isLoaded ? (
          <>
            <GuessMap area={parseCategoryConfig("geo", category.config)} onChange={setPoint} />
            {isLooking && spot && (
              <div className="absolute inset-0">
                <StreetView spot={spot} />
              </div>
            )}
          </>
        ) : (
          <p className="p-4 text-lg">Lade Google Maps...</p>
        )}
      </div>
      <div className="flex shrink-0 gap-2 p-3">
        <Button className={BIG_BUTTON} onPress={onDone}>
          Zurück
        </Button>
        <Button
          color="primary"
          className={BIG_BUTTON}
          isDisabled={!point}
          onPress={() => {
            if (!point) return;
            send({ type: "guess", roundId: round.id, draw, participantId: player.id, ...point });
            onDone();
          }}
        >
          {point ? "Tipp abgeben" : "Tippe auf die Karte"}
        </Button>
      </div>
    </div>
  );
}
