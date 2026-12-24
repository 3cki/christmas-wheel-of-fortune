"use client";

import { useEffect, useState } from "react";
import type { PublicSpot } from "@/lib/live";
import { StreetView } from "./geo-maps";
import { useGoogleMapsLoaded } from "./providers/google-maps-provider";

const POLL_MS = 3000;

/** The current place of a "geo" round on a guest's own phone. Follows the game. */
export default function LookAround({ sessionId }: { sessionId: string }) {
  const [spot, setSpot] = useState<PublicSpot | null>(null);
  const isLoaded = useGoogleMapsLoaded();

  useEffect(() => {
    let isStopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      if (!document.hidden) {
        try {
          const response = await fetch(`/api/look/${sessionId}`, {
            cache: "no-store",
            signal: AbortSignal.timeout(8000),
          });
          if (response.ok) {
            const next: { spot: PublicSpot | null } = await response.json();
            if (!isStopped) setSpot(next.spot);
          }
        } catch {
          // Try again with the next poll.
        }
      }
      if (!isStopped) timer = setTimeout(poll, POLL_MS);
    };
    poll();
    return () => {
      isStopped = true;
      clearTimeout(timer);
    };
  }, [sessionId]);

  return (
    <main className="flex h-dvh flex-col gap-2 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))]">
      {spot && isLoaded ? (
        <>
          <h1 className="text-center text-xl font-bold text-white">Wo ist das? Sieh dich um!</h1>
          <div className="min-h-0 flex-1">
            <StreetView spot={spot} />
          </div>
        </>
      ) : (
        <p className="m-auto max-w-sm text-center text-xl font-bold text-white">
          {spot
            ? "Lade Google Maps..."
            : "Gerade gibt es nichts zu sehen. Der nächste Ort erscheint hier von selbst."}
        </p>
      )}
    </main>
  );
}
