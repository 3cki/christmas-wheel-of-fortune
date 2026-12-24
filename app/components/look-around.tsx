"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Button } from "@heroui/react";
import type { GuessCommand, PublicLook, StartGuessCommand } from "@/lib/live";
import { useCountdown } from "@/app/hooks/use-countdown";
import { GuessCard, type GuessPoint } from "./geo-guess-card";
import { StreetView } from "./geo-maps";
import { useGoogleMapsLoaded } from "./providers/google-maps-provider";

const POLL_MS = 2000;
const START_RETRY_MS = 3000;
/** Instead of a participant's id: looks around, but doesn't guess. */
const ONLY_LOOKING = "-";

type PublicRound = NonNullable<PublicLook["round"]>;

/** A "geo" round on a guest's own phone: say who you are, look around, guess. Follows the game. */
export default function LookAround({ sessionId }: { sessionId: string }) {
  const url = `/api/look/${sessionId}`;
  const storageKey = `look-player-${sessionId}`;
  const [look, setLook] = useState<PublicLook | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [playerId, setPlayerId] = useState<string | null>(null);

  useEffect(() => {
    let isStopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let shown = "";
    const poll = async () => {
      if (!document.hidden) {
        try {
          const response = await fetch(`${url}?player=${playerId ?? ""}`, {
            cache: "no-store",
            signal: AbortSignal.timeout(8000),
          });
          if (response.ok) {
            const next: PublicLook = await response.json();
            const key = JSON.stringify([next.players, next.round]);
            if (!isStopped && key !== shown) {
              if (!shown) setPlayerId(localStorage.getItem(storageKey));
              shown = key;
              setClockOffset(next.now - Date.now());
              setLook(next);
            }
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
  }, [url, storageKey, playerId]);

  const choose = (id: string | null) => {
    setPlayerId(id);
    if (id) localStorage.setItem(storageKey, id);
    else localStorage.removeItem(storageKey);
  };

  if (!look) return <Message>Einen Moment...</Message>;
  const { players, round } = look;
  const player = players.find((p) => p.id === playerId);

  if (!player && playerId !== ONLY_LOOKING) {
    return (
      <Page>
        <h1 className="text-center text-2xl font-bold text-white">Wer bist du?</h1>
        <div className="grid min-h-0 auto-rows-min grid-cols-2 gap-2 overflow-y-auto">
          {players.map((p) => (
            <Button
              key={p.id}
              className="on-sky h-14 text-lg font-semibold"
              onPress={() => choose(p.id)}
            >
              <span className="truncate">{p.name}</span>
            </Button>
          ))}
        </div>
        <Button
          variant="light"
          className="h-12 shrink-0 text-base text-white"
          onPress={() => choose(ONLY_LOOKING)}
        >
          Ich will mich nur umsehen
        </Button>
      </Page>
    );
  }

  const change = (
    <Button className="on-sky h-12 shrink-0 text-base" onPress={() => choose(null)}>
      {player ? `Nicht ${player.name}?` : "Doch mittippen"}
    </Button>
  );
  if (!round) {
    return (
      <Message action={change}>
        {player && `Hallo ${player.name}! `}
        Gerade gibt es nichts zu raten. Der nächste Ort erscheint hier von selbst.
      </Message>
    );
  }
  if (round.showAnswer || !player) {
    return (
      <LookOnly
        round={round}
        title={round.showAnswer ? "Die Auflösung ist auf dem Fernseher!" : "Wo ist das? Sieh dich um!"}
        action={change}
      />
    );
  }
  return (
    <GuestGuess
      key={`${round.id}/${round.draw}/${player.id}`}
      url={url}
      round={round}
      player={player}
      clockOffset={clockOffset}
      onBack={() => choose(null)}
    />
  );
}

function GuestGuess({
  url,
  round,
  player,
  clockOffset,
  onBack,
}: {
  url: string;
  round: PublicRound;
  player: PublicLook["players"][number];
  clockOffset: number;
  onBack: () => void;
}) {
  const left = useCountdown(round.endsAt, clockOffset);
  const [sent, setSent] = useState<GuessPoint | null>(null);
  const [error, setError] = useState("");

  const [isRefused, setIsRefused] = useState(false);
  const target = { roundId: round.id, draw: round.draw, participantId: player.id };

  /** True if the server took it. */
  const post = async (command: GuessCommand | StartGuessCommand): Promise<boolean> => {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(command),
        signal: AbortSignal.timeout(8000),
      });
      const { error }: { error?: string } = await response.json();
      setError(response.ok ? "" : (error ?? "Das hat nicht geklappt."));
      if (response.status === 409) setIsRefused(true);
      return response.ok;
    } catch {
      setError("Keine Verbindung. Versuch es noch mal.");
      return false;
    }
  };

  // The time runs from when the place first shows here. Again until the server
  // has it, in case it doesn't get through.
  const start = useEffectEvent(() => post({ type: "startGuess", ...target }));
  const needsStart = round.isTimed && round.endsAt === null && !isRefused;
  useEffect(() => {
    if (!needsStart) return;
    const first = setTimeout(() => start(), 0);
    const timer = setInterval(() => start(), START_RETRY_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [needsStart]);

  return (
    <GuessCard
      color={round.color}
      area={round.area}
      title={player.name}
      spot={round.spot}
      left={left}
      note={error}
      startLooking
      sent={sent}
      backLabel={`Nicht ${player.name}?`}
      onBack={onBack}
      onGuess={async (point) => {
        if (await post({ type: "guess", ...target, ...point })) setSent(point);
      }}
    />
  );
}

function LookOnly({
  round,
  title,
  action,
}: {
  round: PublicRound;
  title: string;
  action: React.ReactNode;
}) {
  const isLoaded = useGoogleMapsLoaded();
  if (!isLoaded) return <Message>Lade Google Maps...</Message>;
  return (
    <Page>
      <h1 className="text-center text-xl font-bold text-white">{title}</h1>
      <div className="min-h-0 flex-1">
        <StreetView spot={round.spot} />
      </div>
      {action}
    </Page>
  );
}

function Message({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Page>
      <p className="m-auto max-w-sm text-center text-xl font-bold text-white">{children}</p>
      {action}
    </Page>
  );
}

function Page({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex h-dvh flex-col gap-3 pt-[max(0.75rem,var(--safe-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))]">
      {children}
    </main>
  );
}
