"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Button } from "@heroui/react";
import { type GameCategory, type GameParticipant, parseCategoryConfig } from "@/lib/game-types";
import type { GeoChoice, LivePlace, LiveSpot } from "@/lib/live";
import type { RoundView } from "@/app/hooks/use-round";
import { useCountdown } from "@/app/hooks/use-countdown";
import { useSanta } from "@/app/hooks/use-santa";
import { GeoClock } from "./geo-clock";
import { BIG_BUTTON, CoverCard, GuessCard } from "./geo-guess-card";
import { ResultMap } from "./geo-maps";
import { GeoRanking, useNameOf } from "./geo-ranking";
import { useLiveGame } from "./live-game";
import { useGoogleMapsLoaded } from "./providers/google-maps-provider";
import { PlacesAutocomplete } from "./ui/places-autocomplete";

const START_RETRY_MS = 3000;
const CHOICE_BUTTON = "h-12 min-w-24 flex-1 px-2 text-base";

/**
 * On the phone, which goes from hand to hand: tap your name, set a pin, pass it
 * on. Nobody sees the pins of the others before the solution.
 */
export function GeoSummary({ view }: { view: RoundView }) {
  const { participants, send, pending } = useLiveGame();
  const santa = useSanta();
  const [player, setPlayer] = useState<GameParticipant | null>(null);
  const { round } = view;
  const { geo } = round;

  if (round.error) {
    return (
      <>
        <p className="my-auto text-lg text-danger">{round.error}</p>
        <PlaceChooser view={view} />
      </>
    );
  }
  if (!geo.spot) return <p className="my-auto text-lg">Der Fernseher sucht einen Ort...</p>;
  if (round.showAnswer) {
    return (
      <>
        <Solution view={view} spot={geo.spot} />
        <PlaceChooser view={view} />
      </>
    );
  }
  if (player) {
    return <PlayerGuess view={view} spot={geo.spot} player={player} onDone={() => setPlayer(null)} />;
  }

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
          const endsAt = geo.clocks.find((c) => c.participantId === p.id)?.endsAt ?? null;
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
              {!hasGuessed && <PlayerClock endsAt={endsAt} />}
            </Button>
          );
        })}
      </div>
      {geo.clocks.length > 0 && (
        <Button
          className="h-12 w-full shrink-0 text-base"
          isDisabled={pending !== null}
          onPress={() =>
            send({ type: "moreTime", roundId: round.id, draw: geo.draw, participantId: null })
          }
        >
          +30 Sekunden für alle, die schon raten
        </Button>
      )}
      {geo.guesses.length === 0 && <PlaceChooser view={view} />}
    </>
  );
}

function PlayerClock({ endsAt }: { endsAt: number | null }) {
  const { clockOffset } = useLiveGame();
  return <GeoClock left={useCountdown(endsAt, clockOffset)} className="shrink-0 text-base" />;
}

/** The map with the place and every pin, as on the TV, and who was closest. */
function Solution({ view: { round, category }, spot }: { view: RoundView; spot: LiveSpot }) {
  const isLoaded = useGoogleMapsLoaded();
  const nameOf = useNameOf();
  const [isLarge, setIsLarge] = useState(false);
  const { geo } = round;
  const map = isLoaded ? (
    <ResultMap geo={geo} nameOf={nameOf} isPreview={!isLarge} />
  ) : (
    <p className="p-4 text-lg">Lade Google Maps...</p>
  );

  if (isLarge) {
    return (
      <CoverCard
        color={category.color}
        title={spot.label ? `📍 ${spot.label}` : "Lösung"}
        isFullScreen
        footer={
          <Button className={BIG_BUTTON} onPress={() => setIsLarge(false)}>
            Zurück
          </Button>
        }
      >
        {map}
      </CoverCard>
    );
  }
  return (
    <>
      {spot.label && <p className="text-lg font-bold">📍 {spot.label}</p>}
      <div className="relative h-60 w-full shrink-0">
        {map}
        <Button
          className="absolute top-2 right-2 z-10 h-11 text-base shadow-md"
          onPress={() => setIsLarge(true)}
        >
          Karte groß
        </Button>
      </div>
      <GeoRanking geo={geo} className="text-xl" />
    </>
  );
}

/** The map for one player. Their time runs from the first time it opens. */
function PlayerGuess({
  view: { round, category },
  spot,
  player,
  onDone,
}: {
  view: RoundView;
  spot: LiveSpot;
  player: GameParticipant;
  onDone: () => void;
}) {
  const { send, clockOffset } = useLiveGame();
  const { draw, clocks, limitMs } = round.geo;
  const endsAt = clocks.find((c) => c.participantId === player.id)?.endsAt ?? null;
  const left = useCountdown(endsAt, clockOffset);
  const target = { roundId: round.id, draw, participantId: player.id };

  // Again until the server has it, in case it doesn't get through.
  const start = useEffectEvent(() => send({ type: "startGuess", ...target }));
  const needsStart = limitMs > 0 && endsAt === null;
  useEffect(() => {
    if (!needsStart) return;
    start();
    const timer = setInterval(() => start(), START_RETRY_MS);
    return () => clearInterval(timer);
  }, [needsStart]);

  return (
    <GuessCard
      color={category.color}
      area={parseCategoryConfig("geo", category.config)}
      title={`Tipp von ${player.name}`}
      spot={spot}
      left={left}
      onMoreTime={() => send({ type: "moreTime", ...target })}
      backLabel="Zurück"
      onBack={onDone}
      onGuess={(point) => {
        send({ type: "guess", ...target, ...point });
        onDone();
      }}
    />
  );
}

/** Before the round: what the challenge is, and where it goes. */
export function GeoIntro({ view }: { view: RoundView }) {
  return (
    <>
      <p className="my-auto text-lg">{view.category.description}</p>
      <PlaceChooser view={view} />
    </>
  );
}

/** Picks the next place: a well-known one, any one, or one typed in just now. */
function PlaceChooser({ view: { round, category } }: { view: RoundView }) {
  const { send, pending } = useLiveGame();
  const [isTyping, setIsTyping] = useState(false);
  const hasPlaces = parseCategoryConfig("geo", category.config).places.length > 0;
  const go = (geo: GeoChoice) =>
    send({ type: round.step === "intro" ? "challenge" : "another", roundId: round.id, geo });

  if (isTyping) {
    return (
      <OwnPlaceCard
        category={category}
        onDone={() => setIsTyping(false)}
        onStart={(place) => go({ source: "own", place })}
      />
    );
  }
  return (
    <div className="mt-auto flex w-full shrink-0 flex-wrap gap-2 pt-2">
      <p className="w-full text-base">{round.step === "intro" ? "Wohin geht es?" : "Neuer Ort:"}</p>
      {hasPlaces && (
        <Button
          className={CHOICE_BUTTON}
          isDisabled={pending !== null}
          onPress={() => go({ source: "popular" })}
        >
          Bekannter Ort
        </Button>
      )}
      <Button
        className={CHOICE_BUTTON}
        isDisabled={pending !== null}
        onPress={() => go({ source: "random" })}
      >
        Irgendwo
      </Button>
      <Button
        className={CHOICE_BUTTON}
        isDisabled={pending !== null}
        onPress={() => setIsTyping(true)}
      >
        Ort eingeben
      </Button>
    </div>
  );
}

/** Any place, looked up on the spot. Whoever types it in shouldn't play along. */
function OwnPlaceCard({
  category,
  onDone,
  onStart,
}: {
  category: GameCategory;
  onDone: () => void;
  onStart: (place: LivePlace) => void;
}) {
  const isLoaded = useGoogleMapsLoaded();
  const [place, setPlace] = useState<LivePlace | null>(null);
  const { lat, lng, radiusKm } = parseCategoryConfig("geo", category.config);

  return (
    <CoverCard
      color={category.color}
      title="Ort eingeben"
      footer={
        <>
          <Button className={BIG_BUTTON} onPress={onDone}>
            Zurück
          </Button>
          <Button
            color="primary"
            className={BIG_BUTTON}
            isDisabled={!place}
            onPress={() => {
              if (!place) return;
              onStart(place);
              onDone();
            }}
          >
            Los geht&apos;s
          </Button>
        </>
      }
    >
      <div className="flex h-full flex-col gap-2 overflow-y-auto px-4 text-left">
        {isLoaded ? (
          <PlacesAutocomplete
            label="Adresse oder Name, der Fernseher verrät nichts."
            placeholder="z. B. Mauerpark"
            near={{ lat, lng, radiusKm }}
            value={place?.name ?? ""}
            onPlaceSelect={setPlace}
          />
        ) : (
          <p className="text-lg">Lade Google Maps...</p>
        )}
      </div>
    </CoverCard>
  );
}
