"use client";

import { useSyncExternalStore } from "react";

// The Maps JS script is loaded once per page and shared by every component
// that needs it. Components subscribe through useGoogleMapsLoaded().
let isLoaded = false;
let scriptRequested = false;
const listeners = new Set<() => void>();

function markLoaded() {
  isLoaded = true;
  listeners.forEach((listener) => listener());
}

function ensureScript() {
  if (isLoaded || scriptRequested || typeof window === "undefined") return;

  if (window.google?.maps?.places) {
    markLoaded();
    return;
  }

  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    console.error("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not set");
    return;
  }

  scriptRequested = true;
  const script = document.createElement("script");
  script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
  script.async = true;
  script.onload = markLoaded;
  script.onerror = (e) => {
    scriptRequested = false;
    console.error("Failed to load Google Maps:", e);
  };
  document.head.appendChild(script);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  ensureScript();
  return () => {
    listeners.delete(listener);
  };
}

export function useGoogleMapsLoaded() {
  return useSyncExternalStore(
    subscribe,
    () => isLoaded,
    () => false
  );
}
