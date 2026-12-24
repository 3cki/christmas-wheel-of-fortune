"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Button } from "@heroui/react";
import { cardColor } from "@/lib/card-color";
import type { GeoArea } from "@/lib/geo";
import type { PublicSpot } from "@/lib/live";
import { GeoClock, LastSeconds } from "./geo-clock";
import { GuessMap, StreetView } from "./geo-maps";
import { useGoogleMapsLoaded } from "./providers/google-maps-provider";

export const BIG_BUTTON = "h-14 flex-1 text-base font-semibold";

export interface GuessPoint {
  lat: number;
  lng: number;
}

/** Covers the round card, or the whole screen: always on a small phone, else with `isFullScreen`. */
export function CoverCard({
  color,
  title,
  isFullScreen = false,
  action,
  footer,
  children,
}: {
  /** The colour of the category. */
  color: string;
  title: string;
  isFullScreen?: boolean;
  action?: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`on-color inset-0 flex flex-col ${
        isFullScreen
          ? "fixed z-40 safe-area"
          : "absolute z-10 max-[500px]:fixed max-[500px]:z-40 max-[500px]:safe-area"
      }`}
      style={{ backgroundColor: cardColor(color) }}
    >
      <div className="flex min-h-14 shrink-0 items-center gap-2 py-1.5 pr-1.5 pl-4">
        <h1 className="min-w-0 flex-1 truncate text-left text-xl font-bold">{title}</h1>
        {action}
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
      <div className="flex shrink-0 gap-2 p-3">{footer}</div>
    </div>
  );
}

/** The map to set a pin on, and the place to look around. On the remote and on guests' phones. */
export function GuessCard({
  color,
  area,
  title,
  spot,
  left,
  onMoreTime,
  note,
  startLooking = false,
  sent = null,
  backLabel,
  onBack,
  onGuess,
}: {
  color: string;
  area: GeoArea;
  title: string;
  spot: PublicSpot;
  /** Seconds left to guess, see `useCountdown`. */
  left: number | null;
  /** The remote can give more time. */
  onMoreTime?: () => void;
  /** Shown above the buttons. */
  note?: string;
  startLooking?: boolean;
  /** The pin that has arrived, if this card stays open after the guess. */
  sent?: GuessPoint | null;
  backLabel: string;
  onBack: () => void;
  onGuess: (point: GuessPoint) => void;
}) {
  const isLoaded = useGoogleMapsLoaded();
  const [point, setPoint] = useState<GuessPoint | null>(null);
  const [isLooking, setIsLooking] = useState(startLooking);
  // Once opened, Street View stays, so nobody loses their way on it.
  const [hasLooked, setHasLooked] = useState(startLooking);
  const isSent = point !== null && point === sent;

  const look = (next: boolean) => {
    setIsLooking(next);
    if (next) setHasLooked(true);
  };

  // A pin that is set when the time runs out counts.
  const isOver = left !== null && left <= 0;
  const submitLast = useEffectEvent(() => {
    if (point && !isSent) onGuess(point);
  });
  useEffect(() => {
    if (isOver) submitLast();
  }, [isOver]);

  return (
    <CoverCard
      color={color}
      title={title}
      isFullScreen
      action={
        <>
          <GeoClock left={left} className="shrink-0 text-2xl" />
          {onMoreTime && left !== null && (
            <Button
              className="h-11 min-w-0 shrink-0 px-3 text-base"
              aria-label="30 Sekunden mehr"
              onPress={onMoreTime}
            >
              +30 s
            </Button>
          )}
          <Button className="h-11 shrink-0 text-base" onPress={() => look(!isLooking)}>
            {isLooking ? "Zur Karte" : "Umsehen"}
          </Button>
        </>
      }
      footer={
        <>
          <Button className={BIG_BUTTON} onPress={onBack}>
            {backLabel}
          </Button>
          {isLooking && !point && !isOver ? (
            <Button color="primary" className={BIG_BUTTON} onPress={() => look(false)}>
              Tipp setzen
            </Button>
          ) : (
            <Button
              color="primary"
              className={BIG_BUTTON}
              isDisabled={!point || isSent || isOver}
              onPress={() => point && onGuess(point)}
            >
              {isSent ? "✓ Tipp ist da" : isOver ? "Zeit um!" : point ? "Tipp abgeben" : "Tippe auf die Karte"}
            </Button>
          )}
        </>
      }
    >
      {isLoaded ? (
        <>
          <GuessMap area={area} onChange={setPoint} />
          {hasLooked && (
            <div
              inert={!isLooking}
              className={`absolute inset-0 ${isLooking ? "" : "pointer-events-none opacity-0"}`}
            >
              <StreetView spot={spot} />
            </div>
          )}
        </>
      ) : (
        <p className="p-4 text-lg">Lade Google Maps...</p>
      )}
      {/* Not once the guess has arrived. */}
      {!isSent && <LastSeconds left={left} hasPin={point !== null} />}
      {note && (
        <p
          role="alert"
          className="on-white absolute inset-x-3 bottom-3 z-20 rounded-xl p-3 text-center text-base font-bold shadow-lg"
        >
          {note}
        </p>
      )}
    </CoverCard>
  );
}
