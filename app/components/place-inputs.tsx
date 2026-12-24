"use client";

import type { LiveRound } from "@/lib/live";
import { useGoogleMapsLoaded } from "./providers/google-maps-provider";
import { useLiveGame } from "./live-game";
import { PlacesAutocomplete } from "./ui/places-autocomplete";

export function formatDistance(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`;
}

/** The two places of a distance round. Either screen can fill them in. */
export function PlaceInputs({ round }: { round: LiveRound }) {
  const isGoogleMapsLoaded = useGoogleMapsLoaded();
  const { send } = useLiveGame();

  if (!isGoogleMapsLoaded) return <p className="text-default-500">Lade Google Maps...</p>;

  return (
    <div className="flex flex-col gap-4 w-full max-w-md">
      <PlacesAutocomplete
        label="Von:"
        placeholder="Ersten Ort eingeben..."
        value={round.places[0]?.name ?? ""}
        onPlaceSelect={(place) => send({ type: "place", roundId: round.id, slot: 0, place })}
      />
      <div className="flex justify-center">
        <span className="text-2xl">↓</span>
      </div>
      <PlacesAutocomplete
        label="Nach:"
        placeholder="Zweiten Ort eingeben..."
        value={round.places[1]?.name ?? ""}
        onPlaceSelect={(place) => send({ type: "place", roundId: round.id, slot: 1, place })}
      />
    </div>
  );
}
