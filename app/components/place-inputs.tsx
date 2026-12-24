"use client";

import { useCallback } from "react";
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
  const roundId = round.id;

  const selectFrom = useCallback(
    (id: string, name: string) =>
      send({ type: "place", roundId, slot: 0, place: { id, name: name.slice(0, 300) } }),
    [send, roundId]
  );
  const selectTo = useCallback(
    (id: string, name: string) =>
      send({ type: "place", roundId, slot: 1, place: { id, name: name.slice(0, 300) } }),
    [send, roundId]
  );

  if (!isGoogleMapsLoaded) return <p className="text-default-500">Lade Google Maps...</p>;

  return (
    <div className="flex flex-col gap-4 w-full max-w-md">
      <div className="flex flex-col gap-2">
        <label className="text-sm text-default-500">Von:</label>
        <PlacesAutocomplete
          placeholder="Ersten Ort eingeben..."
          value={round.places[0]?.name ?? ""}
          onPlaceSelect={selectFrom}
        />
      </div>
      <div className="flex justify-center">
        <span className="text-2xl">↓</span>
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-sm text-default-500">Nach:</label>
        <PlacesAutocomplete
          placeholder="Zweiten Ort eingeben..."
          value={round.places[1]?.name ?? ""}
          onPlaceSelect={selectTo}
        />
      </div>
    </div>
  );
}
