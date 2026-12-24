"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import type { GameParticipant, GameSession } from "@/lib/game-types";
import type { LiveCommand, LiveSnapshot } from "@/lib/live";
import { GameSessionProvider } from "./game-context";

const POLL_MS = 500;
/** A spin older than this (e.g. after the laptop slept) isn't replayed. */
const REPLAY_GRACE_MS = 3000;

interface LiveGame extends LiveSnapshot {
  /** Add this to Date.now() for the server's time. */
  clockOffset: number;
  /** True while the reindeer run on this screen. */
  isSpinning: boolean;
  /** The round command being sent, to show a spinner on its button. */
  pending: LiveCommand["type"] | null;
  /** False when the last request didn't get through. */
  isOnline: boolean;
  /** Resolves to the state after the command, or null if it didn't get through. */
  send: (command: LiveCommand) => Promise<LiveSnapshot | null>;
}

const LiveGameContext = createContext<LiveGame | null>(null);

export function useLiveGame(): LiveGame {
  const live = useContext(LiveGameContext);
  if (!live) throw new Error("useLiveGame needs a LiveGameProvider");
  return live;
}

function isParticipantCommand(command: LiveCommand): boolean {
  return (
    command.type === "addParticipant" ||
    command.type === "changeGifts" ||
    command.type === "removeParticipant"
  );
}

/** Gift changes show at once, before the server has answered. */
function applyToParticipants(list: GameParticipant[], command: LiveCommand): GameParticipant[] {
  switch (command.type) {
    case "addParticipant":
      return [...list, { id: command.id, name: command.name, gifts: 0 }];
    case "changeGifts":
      return list.map((p) =>
        p.id === command.id ? { ...p, gifts: Math.max(0, p.gifts + command.delta) } : p
      );
    case "removeParticipant":
      return list.filter((p) => p.id !== command.id);
    default:
      return list;
  }
}

function remainingSpin(snapshot: LiveSnapshot): number {
  const { round } = snapshot.state;
  return round?.open ? Math.max(0, round.startedAt + round.spinMs - snapshot.now) : 0;
}

/**
 * Keeps this screen in step with the game on the server: polls the snapshot
 * and sends commands. `spinDelayMs` holds back the result of a spin a little,
 * so the remote control doesn't give it away before the TV shows it.
 */
export function LiveGameProvider({
  session,
  initial,
  spinDelayMs = 0,
  children,
}: {
  session: GameSession;
  initial: LiveSnapshot;
  spinDelayMs?: number;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState(initial);
  // Set by the first poll: `initial` may have been under way for a while.
  const [clockOffset, setClockOffset] = useState(0);
  const [spinMs, setSpinMs] = useState(() => remainingSpin(initial));
  const [pending, setPending] = useState<LiveCommand["type"] | null>(null);
  const [isOnline, setIsOnline] = useState(true);

  const url = `/api/live/${session.id}`;
  const roundId = snapshot.state.round?.id ?? null;
  const seenRound = useRef(initial.state.round?.id ?? null);
  const shown = useRef("");
  // Commands go out one after another. A poll that overlaps one is dropped,
  // since it may still carry the state from before the command.
  const queue = useRef(Promise.resolve());
  const queued = useRef(0);
  const epoch = useRef(0);

  const receive = useCallback(
    (next: LiveSnapshot) => {
      const { round } = next.state;
      if (round && round.id !== seenRound.current) {
        seenRound.current = round.id;
        const age = next.now - round.startedAt;
        setSpinMs(age < round.spinMs + REPLAY_GRACE_MS ? round.spinMs + spinDelayMs : 0);
      }
      const key = JSON.stringify([next.version, next.sessionUpdatedAt, next.participants]);
      if (key === shown.current) return;
      shown.current = key;
      setSnapshot(next);
      setClockOffset(next.now - Date.now());
    },
    [spinDelayMs]
  );

  const request = useCallback(
    async (init?: RequestInit): Promise<LiveSnapshot> => {
      const response = await fetch(url, { cache: "no-store", ...init });
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      }
      if (!response.ok) throw new Error(`Live request failed: ${response.status}`);
      return response.json();
    },
    [url, router]
  );

  // The session was edited since this page loaded: fetch its new content. Not
  // during a race, which would swap the reindeer, unless it lacks the
  // category it has to stop on.
  const { round } = snapshot.state;
  const { sessionUpdatedAt } = snapshot;
  const canRefresh =
    spinMs === 0 || !session.categories.some((c) => c.enabled && c.id === round?.categoryId);
  useEffect(() => {
    if (sessionUpdatedAt !== session.updatedAt && canRefresh) router.refresh();
  }, [sessionUpdatedAt, session.updatedAt, canRefresh, router]);

  useEffect(() => {
    if (spinMs === 0) return;
    const timer = setTimeout(() => setSpinMs(0), spinMs);
    return () => clearTimeout(timer);
  }, [spinMs, roundId]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      clearTimeout(timer);
      const startEpoch = epoch.current;
      if (queued.current === 0 && !document.hidden) {
        try {
          const next = await request({ signal: AbortSignal.timeout(8000) });
          if (stopped) return;
          setIsOnline(true);
          if (queued.current === 0 && epoch.current === startEpoch) receive(next);
        } catch {
          if (stopped) return;
          setIsOnline(false);
        }
      }
      clearTimeout(timer);
      timer = setTimeout(poll, POLL_MS);
    };

    timer = setTimeout(poll, POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [request, receive]);

  const send = useCallback(
    (command: LiveCommand) => {
      const isParticipants = isParticipantCommand(command);
      // These don't block the buttons.
      const isBackground =
        isParticipants || command.type === "ink" || command.type === "startGuess";
      if (isParticipants) {
        // Forget what was shown, so the next snapshot corrects a failed change.
        shown.current = "";
        setSnapshot((s) => ({ ...s, participants: applyToParticipants(s.participants, command) }));
      } else if (!isBackground) {
        setPending(command.type);
      }
      queued.current += 1;
      epoch.current += 1;
      const result = queue.current.then(async () => {
        try {
          const next = await request({
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(command),
            signal: AbortSignal.timeout(20000),
          });
          setIsOnline(true);
          if (queued.current === 1) receive(next);
          return next;
        } catch (error) {
          console.error("Befehl fehlgeschlagen:", error);
          setIsOnline(false);
          return null;
        } finally {
          queued.current -= 1;
          if (!isBackground) setPending(null);
        }
      });
      queue.current = result.then(() => undefined);
      return result;
    },
    [request, receive]
  );

  const value = useMemo(
    () => ({ ...snapshot, clockOffset, isSpinning: spinMs > 0, pending, isOnline, send }),
    [snapshot, clockOffset, spinMs, pending, isOnline, send]
  );

  return (
    <GameSessionProvider value={session}>
      <LiveGameContext.Provider value={value}>{children}</LiveGameContext.Provider>
    </GameSessionProvider>
  );
}
