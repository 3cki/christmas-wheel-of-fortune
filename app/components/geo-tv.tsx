"use client";

import { Spinner } from "@heroui/react";
import { QRCodeSVG } from "qrcode.react";
import { parseCategoryConfig } from "@/lib/game-types";
import type { RoundView } from "@/app/hooks/use-round";
import { useSpotSearch } from "@/app/hooks/use-spot-search";
import { useGeoClock } from "@/app/hooks/use-geo-clock";
import { GeoClock } from "./geo-clock";
import { ResultMap, StreetView } from "./geo-maps";
import { useGameSession } from "./game-context";
import { GeoRanking, useNameOf } from "./geo-ranking";
import { useGoogleMapsLoaded } from "./providers/google-maps-provider";

/** On the TV: the place in Street View, then the map with all guesses. */
export function GeoContent({ view }: { view: RoundView }) {
  useSpotSearch(view);
  const left = useGeoClock(view.round);
  const isLoaded = useGoogleMapsLoaded();
  const nameOf = useNameOf();
  const session = useGameSession();
  const { round, category } = view;
  const { geo } = round;
  const { prompt } = parseCategoryConfig("geo", category.config);
  const count = geo.guesses.length;

  if (round.error) {
    return <p className="m-auto text-3xl text-danger">{round.error}</p>;
  }
  if (!geo.spot || !isLoaded) {
    return (
      <div className="m-auto flex flex-col items-center gap-6">
        <Spinner size="lg" />
        <p className="text-3xl">Wir reisen an einen geheimen Ort...</p>
      </div>
    );
  }

  if (round.showAnswer) {
    return (
      <div className="flex min-h-0 flex-1 gap-6">
        <div className="min-w-0 flex-1">
          <ResultMap geo={geo} nameOf={nameOf} />
        </div>
        <div className="flex w-1/3 max-w-lg flex-col gap-4 overflow-y-auto">
          {geo.spot.label && <p className="text-2xl font-bold">📍 {geo.spot.label}</p>}
          <GeoRanking geo={geo} className="text-3xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex min-h-0 flex-1 gap-6">
        <div className="min-w-0 flex-1">
          <StreetView spot={geo.spot} />
        </div>
        <div className="flex w-1/5 shrink-0 flex-col items-center justify-center gap-4 text-center">
          <GeoClock left={left} className="text-6xl" />
          <QRCodeSVG
            value={`${window.location.origin}/look/${session.id}`}
            marginSize={3}
            title="QR-Code zum Mitraten"
            className="h-auto w-full rounded-2xl"
          />
          <p className="text-2xl font-bold">Code mit dem Handy scannen, umsehen und tippen.</p>
        </div>
      </div>
      {/* No names: a missing one would give away who brought the present. */}
      <p className="text-center text-2xl">
        {prompt && <span className="font-bold">{prompt} </span>}
        {count === 0
          ? "Setzt eure Pins auf dem Handy."
          : count === 1
            ? "1 Tipp ist da."
            : `${count} Tipps sind da.`}
      </p>
    </div>
  );
}
