import type { LiveGeo, LiveGuess } from "./live";

interface LatLng {
  lat: number;
  lng: number;
}

/** A circle on the map to draw random places from. */
export interface GeoArea extends LatLng {
  radiusKm: number;
}

const KM_PER_DEGREE = 111.32;

/** The point that lies this far away in a compass direction. */
export function pointAt({ lat, lng }: LatLng, distanceKm: number, heading: number): LatLng {
  const angle = (heading * Math.PI) / 180;
  return {
    lat: lat + (distanceKm * Math.cos(angle)) / KM_PER_DEGREE,
    lng: lng + (distanceKm * Math.sin(angle)) / (KM_PER_DEGREE * Math.cos((lat * Math.PI) / 180)),
  };
}

/** Every spot in the circle is equally likely. */
export function randomPointIn(area: GeoArea): LatLng {
  return pointAt(area, area.radiusKm * Math.sqrt(Math.random()), Math.random() * 360);
}

/** Compass direction from one point to another, 0 is north. */
export function headingTo(from: LatLng, to: LatLng): number {
  const rad = Math.PI / 180;
  const Δλ = (to.lng - from.lng) * rad;
  const y = Math.sin(Δλ) * Math.cos(to.lat * rad);
  const x =
    Math.cos(from.lat * rad) * Math.sin(to.lat * rad) -
    Math.sin(from.lat * rad) * Math.cos(to.lat * rad) * Math.cos(Δλ);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

/** Closest first. */
export function rankGuesses({ guesses }: LiveGeo): LiveGuess[] {
  return [...guesses].sort((a, b) => a.distance - b.distance);
}
