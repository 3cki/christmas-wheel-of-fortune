import { useEffect } from "react";
import { parseCategoryConfig } from "@/lib/game-types";
import { type GeoArea, randomPointIn } from "@/lib/geo";
import type { LiveSpot } from "@/lib/live";
import { useGoogleMapsLoaded } from "@/app/components/providers/google-maps-provider";
import { useLiveGame } from "@/app/components/live-game";
import type { RoundView } from "./use-round";

const ATTEMPTS = 12;
/** Also covers Google Maps not loading at all, e.g. without an API key. */
const TIMEOUT_MS = 15_000;

/** A random official Street View picture in the area, or null. */
async function findSpot(area: GeoArea, isCancelled: () => boolean): Promise<LiveSpot | null> {
  const service = new google.maps.StreetViewService();
  // Search further around each point when the area is large.
  const radius = Math.min(50_000, Math.max(300, area.radiusKm * 50));
  for (let i = 0; i < ATTEMPTS && !isCancelled(); i++) {
    try {
      const { data } = await service.getPanorama({
        location: randomPointIn(area),
        radius,
        preference: google.maps.StreetViewPreference.NEAREST,
        sources: [google.maps.StreetViewSource.GOOGLE, google.maps.StreetViewSource.OUTDOOR],
      });
      const { location, tiles } = data;
      if (!location?.latLng || !location.pano) continue;
      return {
        ...location.latLng.toJSON(),
        pano: location.pano,
        heading: tiles?.centerHeading ?? 0,
        label: (location.description ?? "").slice(0, 300),
      };
    } catch (error) {
      // Nothing there (ZERO_RESULTS) is normal in forests and lakes.
      console.warn("Street View search:", error);
    }
  }
  return null;
}

/** On the TV: finds the place of a "geo" round and tells the server. */
export function useSpotSearch({ round, category }: RoundView): void {
  const { send } = useLiveGame();
  const isLoaded = useGoogleMapsLoaded();
  const { lat, lng, radiusKm } = parseCategoryConfig("geo", category.config);
  const roundId = round.id;
  const { draw } = round.geo;
  const isSearching = round.open && !round.geo.spot && !round.error;

  useEffect(() => {
    if (!isSearching) return;
    let isDone = false;
    const finish = (spot: LiveSpot | null) => {
      if (isDone) return;
      isDone = true;
      send({ type: "spot", roundId, draw, spot });
    };
    const timer = setTimeout(() => finish(null), TIMEOUT_MS);
    if (isLoaded) findSpot({ lat, lng, radiusKm }, () => isDone).then(finish);
    return () => {
      isDone = true;
      clearTimeout(timer);
    };
  }, [isSearching, isLoaded, roundId, draw, lat, lng, radiusKm, send]);
}
