import type { LiveGeo, LiveGuess } from "./live";

/** A circle on the map to draw random places from. */
export interface GeoArea {
  lat: number;
  lng: number;
  radiusKm: number;
}

const KM_PER_DEGREE = 111.32;

/** Every spot in the circle is equally likely. */
export function randomPointIn({ lat, lng, radiusKm }: GeoArea): { lat: number; lng: number } {
  const distance = radiusKm * Math.sqrt(Math.random());
  const angle = Math.random() * 2 * Math.PI;
  return {
    lat: lat + (distance * Math.cos(angle)) / KM_PER_DEGREE,
    lng: lng + (distance * Math.sin(angle)) / (KM_PER_DEGREE * Math.cos((lat * Math.PI) / 180)),
  };
}

/** Closest first. */
export function rankGuesses({ guesses }: LiveGeo): LiveGuess[] {
  return [...guesses].sort((a, b) => a.distance - b.distance);
}
