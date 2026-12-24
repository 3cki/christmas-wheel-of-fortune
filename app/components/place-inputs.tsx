"use client";

import { Button } from "@heroui/react";
import type { RoundView } from "@/app/hooks/use-round";
import { parseCategoryConfig } from "@/lib/game-types";
import { useGoogleMapsLoaded } from "./providers/google-maps-provider";
import { useLiveGame } from "./live-game";
import { PlacesAutocomplete } from "./ui/places-autocomplete";

export function formatDistance(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`;
}

const SLOTS = [
  { slot: 0, label: "Von:", placeholder: "Ersten Ort eingeben..." },
  { slot: 1, label: "Nach:", placeholder: "Zweiten Ort eingeben..." },
] as const;

/**
 * The two places of a distance round, typed in or drawn from the category's
 * list. Either screen can fill them in. Random ones work without Google Maps.
 */
export function PlaceInputs({ view: { round, category } }: { view: RoundView }) {
  const isGoogleMapsLoaded = useGoogleMapsLoaded();
  const { send, pending } = useLiveGame();
  const hasRandom = parseCategoryConfig("distance", category.config).places.length > 0;
  const draw = (slots: (0 | 1)[]) => send({ type: "randomPlaces", roundId: round.id, slots });

  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      {SLOTS.map(({ slot, label, placeholder }) => (
        <div key={slot} className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            {isGoogleMapsLoaded ? (
              <PlacesAutocomplete
                label={label}
                placeholder={placeholder}
                value={round.places[slot]?.name ?? ""}
                onPlaceSelect={(place) => send({ type: "place", roundId: round.id, slot, place })}
              />
            ) : (
              <div className="flex flex-col gap-2 text-left">
                <span className="text-sm text-default-500">{label}</span>
                <p className="on-white flex h-14 items-center rounded-xl px-4 text-lg">
                  <span className="truncate">
                    {round.places[slot]?.name ?? "Lade Google Maps..."}
                  </span>
                </p>
              </div>
            )}
          </div>
          {hasRandom && (
            <Button
              isIconOnly
              // Next to the field, below its label.
              className="mt-7 h-14 w-14 text-2xl"
              aria-label={`${label} zufälliger Ort`}
              isDisabled={pending !== null}
              onPress={() => draw([slot])}
            >
              🎲
            </Button>
          )}
        </div>
      ))}
      {hasRandom && (
        <Button
          className="h-14 shrink-0 text-base font-semibold"
          isDisabled={pending !== null}
          onPress={() => draw([0, 1])}
        >
          🎲 Zwei zufällige Orte
        </Button>
      )}
    </div>
  );
}
