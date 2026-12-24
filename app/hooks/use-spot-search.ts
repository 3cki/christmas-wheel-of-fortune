import { useEffect } from "react";
import { distanceInMeters } from "@/lib/distance";
import { parseCategoryConfig } from "@/lib/game-types";
import { type GeoArea, headingTo, pointAt, randomPointIn } from "@/lib/geo";
import type { LivePlace, LiveSpot } from "@/lib/live";
import { useGoogleMapsLoaded } from "@/app/components/providers/google-maps-provider";
import { useLiveGame } from "@/app/components/live-game";
import type { RoundView } from "./use-round";

const ATTEMPTS = 12;
/** Also covers Google Maps not loading at all, e.g. without an API key. */
const TIMEOUT_MS = 15_000;

/** Meters away from a chosen place, for a good look at it. */
const VIEW_DISTANCE = 70;
const VIEW_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];
/** Some places, like parks, have no street close by. */
const TARGET_RADII = [100, 300, 1000];

/** The nearest official Street View picture, or null. */
async function findPanorama(location: google.maps.LatLngLiteral, radius: number) {
  try {
    const { data } = await new google.maps.StreetViewService().getPanorama({
      location,
      radius,
      preference: google.maps.StreetViewPreference.NEAREST,
      sources: [google.maps.StreetViewSource.GOOGLE, google.maps.StreetViewSource.OUTDOOR],
    });
    if (!data.location?.latLng || !data.location.pano) return null;
    return {
      ...data.location.latLng.toJSON(),
      pano: data.location.pano,
      heading: data.tiles?.centerHeading ?? 0,
      label: (data.location.description ?? "").slice(0, 300),
    };
  } catch (error) {
    // Nothing there (ZERO_RESULTS) is normal in forests and lakes.
    console.warn("Street View search:", error);
    return null;
  }
}

/**
 * A little away from the chosen place and looking at it. The very nearest
 * picture is often inside the building or right in front of a wall.
 */
async function findTarget(target: LivePlace): Promise<LiveSpot | null> {
  const aim = (spot: LiveSpot) => ({
    ...spot,
    heading: headingTo(spot, target),
    label: target.name,
  });
  const around = await Promise.all(
    VIEW_ANGLES.map((angle) => findPanorama(pointAt(target, VIEW_DISTANCE / 1000, angle), 40))
  );
  const views = around.filter(
    (spot): spot is LiveSpot =>
      // Pictures from inside a building have no address.
      spot !== null && spot.label !== "" && distanceInMeters(spot, target) >= 30
  );
  if (views.length) return aim(views[Math.floor(Math.random() * views.length)]);
  for (const radius of TARGET_RADII) {
    const spot = await findPanorama(target, radius);
    if (spot) return aim(spot);
  }
  return null;
}

/** Anywhere in the area. */
async function findRandom(area: GeoArea, isCancelled: () => boolean): Promise<LiveSpot | null> {
  // Search further around each point when the area is large.
  const radius = Math.min(50_000, Math.max(300, area.radiusKm * 50));
  for (let i = 0; i < ATTEMPTS && !isCancelled(); i++) {
    const spot = await findPanorama(randomPointIn(area), radius);
    if (spot) return spot;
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
  // As text, so that a new snapshot of the same target doesn't start over.
  const targetKey = JSON.stringify(round.geo.target);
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
    if (isLoaded) {
      const target: LivePlace | null = JSON.parse(targetKey);
      (target ? findTarget(target) : findRandom({ lat, lng, radiusKm }, () => isDone)).then(finish);
    }
    return () => {
      isDone = true;
      clearTimeout(timer);
    };
  }, [isSearching, isLoaded, roundId, draw, targetKey, lat, lng, radiusKm, send]);
}
