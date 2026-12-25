"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@heroui/react";
import type { LiveGeo, PublicSpot } from "@/lib/live";
import { type GeoArea, rankGuesses } from "@/lib/geo";

// The Google Maps views of a "geo" round. Only render them once Google Maps is
// loaded (useGoogleMapsLoaded).

type LatLng = google.maps.LatLngLiteral;

const GUESS_COLORS = [
  "#2563eb",
  "#db2777",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#65a30d",
  "#dc2626",
  "#475569",
];

/** By order of guessing, so a colour stays with its person. */
export function guessColor(geo: LiveGeo, participantId: string): string {
  const index = geo.guesses.findIndex((g) => g.participantId === participantId);
  return GUESS_COLORS[Math.max(0, index) % GUESS_COLORS.length];
}

function createMap(element: HTMLElement): google.maps.Map {
  return new google.maps.Map(element, {
    disableDefaultUI: true,
    zoomControl: true,
    // Fits the area closely instead of rounding to the next zoom level.
    isFractionalZoomEnabled: true,
    clickableIcons: false,
    gestureHandling: "greedy",
  });
}

function pin(color: string): google.maps.Symbol {
  return {
    path: "M0 0C-2-8-9-11-9-19a9 9 0 1 1 18 0C9-11 2-8 0 0z",
    fillColor: color,
    fillOpacity: 1,
    strokeColor: "#ffffff",
    strokeWeight: 2,
    scale: 1.4,
    labelOrigin: new google.maps.Point(0, -36),
  };
}

/** Look and walk around, without the address or street names. */
export function StreetView({ spot }: { spot: PublicSpot }) {
  const elementRef = useRef<HTMLDivElement>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const { pano, heading } = spot;

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const panorama = new google.maps.StreetViewPanorama(element, {
      pano,
      pov: { heading, pitch: 0 },
      addressControl: false,
      showRoadLabels: false,
      fullscreenControl: false,
      motionTracking: false,
      motionTrackingControl: false,
    });
    panoramaRef.current = panorama;
    return () => {
      panorama.setVisible(false);
      google.maps.event.clearInstanceListeners(panorama);
      panoramaRef.current = null;
      element.replaceChildren();
    };
  }, [pano, heading]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl bg-default-200">
      <div ref={elementRef} className="isolate h-full w-full" />
      <Button
        className="absolute z-10 top-3 left-3 text-base shadow-md"
        onPress={() => {
          panoramaRef.current?.setPano(pano);
          panoramaRef.current?.setPov({ heading, pitch: 0 });
        }}
      >
        Zum Start
      </Button>
    </div>
  );
}

/** Tap to set the pin, tap again to move it. */
export function GuessMap({
  area,
  onChange,
}: {
  area: GeoArea;
  onChange: (point: LatLng) => void;
}) {
  const elementRef = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  // The map keeps the area it started with, so it doesn't jump under a finger.
  const [{ lat, lng, radiusKm }] = useState(area);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const map = createMap(element);
    const circle = new google.maps.Circle({ center: { lat, lng }, radius: radiusKm * 1000 });
    const bounds = circle.getBounds();
    if (bounds) map.fitBounds(bounds, 0);
    const marker = new google.maps.Marker({ icon: pin("#dc2626") });
    map.addListener("click", ({ latLng }: google.maps.MapMouseEvent) => {
      if (!latLng) return;
      marker.setPosition(latLng);
      marker.setMap(map);
      onChangeRef.current(latLng.toJSON());
    });
    return () => {
      google.maps.event.clearInstanceListeners(map);
      element.replaceChildren();
    };
  }, [lat, lng, radiusKm]);

  return <div ref={elementRef} className="h-full w-full" />;
}

/** The solution, with a line to every guess. A preview can't be moved, so the page still scrolls. */
export function ResultMap({
  geo,
  nameOf,
  isPreview = false,
}: {
  geo: LiveGeo;
  nameOf: (id: string) => string;
  isPreview?: boolean;
}) {
  const elementRef = useRef<HTMLDivElement>(null);
  // As text, so that a new snapshot with the same guesses doesn't redraw the map.
  const drawing = JSON.stringify({
    spot: geo.spot && { lat: geo.spot.lat, lng: geo.spot.lng },
    guesses: rankGuesses(geo).map(({ participantId, lat, lng }) => ({
      name: nameOf(participantId),
      color: guessColor(geo, participantId),
      position: { lat, lng },
    })),
  });

  useEffect(() => {
    const element = elementRef.current;
    const { spot, guesses }: {
      spot: LatLng | null;
      guesses: { name: string; color: string; position: LatLng }[];
    } = JSON.parse(drawing);
    if (!element || !spot) return;

    const map = createMap(element);
    if (isPreview) map.setOptions({ zoomControl: false });
    const bounds = new google.maps.LatLngBounds(spot);
    for (const { name, color, position } of guesses) {
      bounds.extend(position);
      new google.maps.Polyline({
        map,
        path: [position, spot],
        strokeColor: color,
        strokeWeight: 4,
        strokeOpacity: 0.8,
      });
      new google.maps.Marker({
        map,
        position,
        icon: pin(color),
        label: { text: name, className: "geo-label", fontWeight: "700", fontSize: "18px" },
      });
    }
    new google.maps.Marker({
      map,
      position: spot,
      zIndex: 1000,
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 13,
        fillColor: "#16a34a",
        fillOpacity: 1,
        strokeColor: "#ffffff",
        strokeWeight: 4,
      },
    });
    // Without this a very close guess would zoom in to a single house.
    google.maps.event.addListenerOnce(map, "idle", () => {
      if ((map.getZoom() ?? 0) > 16) map.setZoom(16);
    });
    map.fitBounds(bounds, { top: 80, bottom: 40, left: 70, right: 70 });
    return () => {
      google.maps.event.clearInstanceListeners(map);
      element.replaceChildren();
    };
  }, [drawing, isPreview]);

  return (
    <div
      ref={elementRef}
      inert={isPreview}
      className={`isolate h-full w-full overflow-hidden rounded-xl ${isPreview ? "pointer-events-none" : ""}`}
    />
  );
}
