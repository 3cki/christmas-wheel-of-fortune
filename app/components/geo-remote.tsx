"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { type GameCategory, type GameParticipant, parseCategoryConfig } from "@/lib/game-types";
import type { GeoChoice, LivePlace } from "@/lib/live";
import type { RoundView } from "@/app/hooks/use-round";
import { useGeoClock } from "@/app/hooks/use-geo-clock";
import { useSanta } from "@/app/hooks/use-santa";
import { GeoClock } from "./geo-clock";
import { BIG_BUTTON, CoverCard, GuessCard } from "./geo-guess-card";
import { GeoRanking } from "./geo-ranking";
import { useLiveGame } from "./live-game";
import { useGoogleMapsLoaded } from "./providers/google-maps-provider";
import { PlacesAutocomplete } from "./ui/places-autocomplete";

const CHOICE_BUTTON = "h-12 min-w-24 flex-1 px-2 text-base";

/**
 * On the phone, which goes from hand to hand: tap your name, set a pin, pass it
 * on. Nobody sees the pins of the others before the solution.
 */
export function GeoSummary({ view }: { view: RoundView }) {
  const { participants, send, pending } = useLiveGame();
  const santa = useSanta();
  const [player, setPlayer] = useState<GameParticipant | null>(null);
  const { round, category } = view;
  const { geo } = round;
  const left = useGeoClock(round);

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
        <GeoRanking geo={geo} className="text-xl" />
        <PlaceChooser view={view} />
      </>
    );
  }
  if (player) {
    return (
      <GuessCard
        color={category.color}
        area={parseCategoryConfig("geo", category.config)}
        title={`Tipp von ${player.name}`}
        spot={geo.spot}
        left={left}
        backLabel="Zurück"
        onBack={() => setPlayer(null)}
        onGuess={(point) => {
          send({
            type: "guess",
            roundId: round.id,
            draw: geo.draw,
            participantId: player.id,
            ...point,
          });
          setPlayer(null);
        }}
      />
    );
  }

  // Only those who can win the present that is up.
  const players = santa.current ? santa.contenders : participants;
  if (players.length === 0) {
    return <p className="my-auto text-lg">Trage zuerst Teilnehmer ein.</p>;
  }
  return (
    <>
      {left !== null && (
        <div className="flex w-full items-center justify-between gap-2">
          <GeoClock left={left} className="text-3xl" />
          <Button
            className="h-11 text-base"
            isDisabled={pending !== null}
            onPress={() => send({ type: "moreTime", roundId: round.id, draw: geo.draw })}
          >
            +30 Sekunden
          </Button>
        </div>
      )}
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
      {geo.guesses.length === 0 && <PlaceChooser view={view} />}
    </>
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
