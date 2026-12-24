"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { GeoArea } from "@/lib/geo";
import type { LivePlace } from "@/lib/live";

interface PlacesAutocompleteProps {
  label: string;
  placeholder?: string;
  /** Name of the chosen place, also when it was picked on another screen. */
  value?: string;
  /** Places around here come first. */
  near?: GeoArea;
  onPlaceSelect: (place: LivePlace) => void;
}

const DEBOUNCE_MS = 250;
const SEARCH_ERROR = "Die Ortssuche funktioniert gerade nicht.";

type Prediction = google.maps.places.PlacePrediction;

const nameOf = (prediction: Prediction) => prediction.mainText?.text ?? prediction.text.text;

/**
 * Place search on Places API (New). Only render it once Google Maps is loaded.
 * The coordinates are looked up here because the API key is restricted to the
 * website, and Google refuses such keys in calls from a server.
 */
export function PlacesAutocomplete({
  label,
  placeholder = "Ort suchen...",
  value = "",
  near,
  onPlaceSelect,
}: PlacesAutocompleteProps) {
  const baseId = useId();
  const [query, setQuery] = useState(value);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [error, setError] = useState("");

  // Google bills the searches up to a pick as one session.
  const sessionToken = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Go up with every new search or pick, so late answers can be dropped.
  const searchId = useRef(0);
  const pickId = useRef(0);

  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setQuery(value);
    setPredictions([]);
    setError("");
  }

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      searchId.current++;
      pickId.current++;
    },
    []
  );

  const cancelSearch = () => {
    clearTimeout(timer.current);
    searchId.current++;
    setPredictions([]);
  };

  const search = async (input: string) => {
    const id = ++searchId.current;
    try {
      sessionToken.current ??= new google.maps.places.AutocompleteSessionToken();
      const { suggestions } =
        await google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input,
          language: "de",
          // Google allows at most 50 km.
          locationBias: near && {
            center: { lat: near.lat, lng: near.lng },
            radius: Math.min(50, near.radiusKm) * 1000,
          },
          sessionToken: sessionToken.current,
        });
      if (id !== searchId.current) return;
      setPredictions(suggestions.flatMap((s) => s.placePrediction ?? []));
      setActiveIndex(0);
      setError("");
    } catch (e) {
      console.error("Place search failed:", e);
      if (id !== searchId.current) return;
      setPredictions([]);
      setError(SEARCH_ERROR);
    }
  };

  const handleChange = (input: string) => {
    setQuery(input);
    pickId.current++;
    if (!input.trim()) {
      cancelSearch();
      return;
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => search(input), DEBOUNCE_MS);
  };

  const select = async (prediction: Prediction) => {
    cancelSearch();
    const id = ++pickId.current;
    const name = nameOf(prediction).slice(0, 300);
    setQuery(name);
    // fetchFields ends the session.
    sessionToken.current = null;
    try {
      const { place } = await prediction.toPlace().fetchFields({ fields: ["location"] });
      if (id !== pickId.current) return;
      if (!place.location) throw new Error("Place has no location");
      setError("");
      onPlaceSelect({ name, lat: place.location.lat(), lng: place.location.lng() });
    } catch (e) {
      console.error("Place details failed:", e);
      if (id === pickId.current) setError(SEARCH_ERROR);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") e.preventDefault();
    if (predictions.length === 0) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((i) => (i + step + predictions.length) % predictions.length);
    } else if (e.key === "Enter") {
      select(predictions[activeIndex]);
    } else if (e.key === "Escape") {
      // Closes the list only, not the modal around it.
      e.stopPropagation();
      cancelSearch();
    }
  };

  const isOpen = predictions.length > 0;

  return (
    <div className="flex flex-col gap-2 text-left">
      <label htmlFor={`${baseId}-input`} className="text-sm text-default-500">
        {label}
      </label>
      <input
        id={`${baseId}-input`}
        type="text"
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={`${baseId}-list`}
        aria-autocomplete="list"
        aria-activedescendant={isOpen ? `${baseId}-${activeIndex}` : undefined}
        placeholder={placeholder}
        value={query}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={cancelSearch}
        autoComplete="off"
        className="w-full h-14 px-4 text-lg on-white rounded-xl focus:outline-hidden focus:ring-2 focus:ring-primary transition-colors"
      />
      {isOpen && (
        <div className="overflow-hidden on-white rounded-xl border border-default-200 shadow-md">
          <ul id={`${baseId}-list`} role="listbox" aria-label={label}>
            {predictions.map((prediction, i) => (
              <li
                key={prediction.placeId}
                id={`${baseId}-${i}`}
                role="option"
                aria-selected={i === activeIndex}
                // Keep the focus in the input, or its blur closes the list first.
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiveIndex(i)}
                onClick={() => select(prediction)}
                className={`cursor-pointer px-4 py-2 ${i === activeIndex ? "bg-default-100" : ""}`}
              >
                <span className="block truncate text-lg">{nameOf(prediction)}</span>
                {prediction.secondaryText && (
                  <span className="block truncate text-sm text-default-500">
                    {prediction.secondaryText.text}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {/* Google requires this attribution next to the predictions. */}
          <p translate="no" className="px-4 py-1 text-right text-xs text-default-500">
            Google Maps
          </p>
        </div>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
