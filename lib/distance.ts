import "server-only";

// Haversine formula to calculate distance between two points on Earth
function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c); // Distance in meters
}

function placeDetailsUrl(placeId: string, apiKey: string): string {
  const url = new URL("https://maps.googleapis.com/maps/api/place/details/json");
  url.searchParams.set("place_id", placeId);
  url.searchParams.set("fields", "geometry");
  url.searchParams.set("key", apiKey);
  return url.toString();
}

async function placeLocation(placeId: string): Promise<{ lat: number; lng: number }> {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!apiKey) throw new Error("Google Maps API key not configured");
  const response = await fetch(placeDetailsUrl(placeId, apiKey));
  const data = await response.json();
  if (data.status !== "OK") throw new Error(`Place details failed: ${data.status}`);
  return data.result.geometry.location;
}

/** Straight-line distance between two Google places, in meters. */
export async function distanceBetweenPlaces(id1: string, id2: string): Promise<number> {
  const [a, b] = await Promise.all([placeLocation(id1), placeLocation(id2)]);
  return calculateHaversineDistance(a.lat, a.lng, b.lat, b.lng);
}
