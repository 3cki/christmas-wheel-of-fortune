"use client";

import { useMemo, useState } from "react";
import { Button, Input } from "@heroui/react";
import {
  MinusIcon,
  PencilSquareIcon,
  PlusIcon,
  SpeakerWaveIcon,
  TrashIcon,
} from "@heroicons/react/24/solid";
import { type GameSession, parseCategoryConfig } from "@/lib/game-types";
import type { LiveSnapshot } from "@/lib/live";
import { useCloseRound } from "@/app/hooks/use-close-round";
import { type RoundView, useRound } from "@/app/hooks/use-round";
import { useWakeLock } from "@/app/hooks/use-wake-lock";
import { useGameSession } from "./game-context";
import { DrawPad } from "./draw-pad";
import { GiftPrompt } from "./gift-prompt";
import { GeoIntro, GeoSummary } from "./geo-remote";
import { LiveGameProvider, useLiveGame } from "./live-game";
import { PlaceInputs, formatDistance } from "./place-inputs";
import { RemoteControls } from "./remote-controls";
import { RoundActions } from "./round-actions";
import { cardColor } from "@/lib/card-color";
import { Backdrop } from "./backdrop";
import { Reindeer } from "./reindeer";
import { RaceTrack } from "./reindeer-race";
import { countLabel, useSanta } from "@/app/hooks/use-santa";
import { PresentsPanel } from "./presents-panel";
import { SantaCard, StackShortcut, UndoButton } from "./santa-remote";
import { isInvolved } from "@/lib/santa";

/** The TV learns of a spin up to one poll later, so wait that long for it. */
const SPIN_DELAY_MS = 800;
/** The same for the start of the race, so the phone doesn't finish first. */
const RACE_DELAY_MS = 500;

/**
 * Remote control for a phone. Two equal halves along the long side of the
 * screen, so on an unfolded iPhone Duo nothing sits across the hinge: left
 * and right when held sideways, top and bottom when held upright.
 */
export default function Remote({
  session,
  initial,
}: {
  session: GameSession;
  initial: LiveSnapshot;
}) {
  const { settings } = session;
  useWakeLock();

  return (
    <LiveGameProvider session={session} initial={initial} spinDelayMs={SPIN_DELAY_MS}>
      <Backdrop from={settings.backgroundFrom} to={settings.backgroundTo} />
      <div
        className="h-dvh touch-manipulation select-none safe-area"
      >
        <Panels />
        <ConnectionNotice />
      </div>
    </LiveGameProvider>
  );
}

function ConnectionNotice() {
  const { isOnline } = useLiveGame();
  if (isOnline) return null;
  return (
    <p
      role="status"
      className="fixed inset-x-0 top-(--safe-top) z-50 bg-danger p-2 text-center text-base text-white"
    >
      Keine Verbindung. Neuer Versuch läuft...
    </p>
  );
}

/** The two halves, or the sheet over the whole screen while someone draws. */
function Panels() {
  const view = useRound();
  const isDrawing = view?.category.kind === "draw" && view.round.step === "challenge";
  return (
    <>
      {isDrawing && <DrawPad key={`${view.round.id}/${view.round.drawing.draw}`} view={view} />}
      {/* Only hidden, so that a half-typed name is still there afterwards. */}
      <main className={isDrawing ? "hidden" : "grid h-full portrait:grid-rows-2 landscape:grid-cols-2"}>
        <section className="min-h-0 min-w-0 p-3" aria-label="Spiel">
          <RemoteControls>
            <RoundPanel />
          </RemoteControls>
        </section>
        <section className="min-h-0 min-w-0 p-3" aria-label="Teilnehmer und Geschenke">
          <ListPanel />
        </section>
      </main>
    </>
  );
}

function RoundPanel() {
  const { isSpinning, state, participants } = useLiveGame();
  const { round } = state;
  const view = useRound();
  const santa = useSanta();
  if (view) return <RoundCard view={view} />;
  if (isSpinning) return <RacePanel />;
  if (santa.view) return <SantaCard view={santa.view} />;
  if (round?.asksForGifts && !santa.current && participants.length > 0) {
    return <GiftPrompt key={round.id} round={round} />;
  }
  return <SpinPanel />;
}

/** The race from the TV, small. */
function RacePanel() {
  const { categories } = useGameSession();
  const enabled = useMemo(() => categories.filter((c) => c.enabled), [categories]);
  return (
    <div className="relative h-full overflow-hidden rounded-3xl bg-primary-50 shadow-xl">
      <p role="status" className="sr-only">
        Das Rennen läuft...
      </p>
      <RaceTrack categories={enabled} isCompact startDelayMs={RACE_DELAY_MS} />
    </div>
  );
}

function SpinPanel() {
  const { categories, settings } = useGameSession();
  const { state, pending, send } = useLiveGame();
  const hasCategories = categories.some((c) => c.enabled);
  // An open round without a card yet: its category is still being loaded.
  const isWaiting = pending === "spin" || state.round?.open === true;
  const { current, stack, leftForAll, nameOf, numberOf } = useSanta();

  return (
    <div className="flex h-full flex-col items-center justify-center-safe gap-3 overflow-y-auto">
      {current && stack && (
        <p className="shrink-0 text-center text-xl font-bold text-white">
          🎅 Stapel für {nameOf(current.recipientId)}{" "}
          <span className="font-normal">({countLabel(stack.length)})</span>
        </p>
      )}
      {current && !stack && (
        <p className="shrink-0 text-center text-xl font-bold text-white">
          🎁 Geschenk Nr. {numberOf(current)}{" "}
          <span className="font-normal">
            {leftForAll === 1 ? "(das letzte)" : `(noch ${leftForAll})`}
          </span>
        </p>
      )}
      <button
        type="button"
        disabled={isWaiting || !hasCategories}
        onClick={() => send({ type: "spin" })}
        className="flex h-[72%] min-h-36 flex-col items-center gap-3 transition-transform active:scale-95 disabled:opacity-80"
      >
        <span
          aria-hidden
          className="flex aspect-square max-h-72 min-h-0 flex-1 items-center justify-center rounded-full border-8 border-secondary bg-white p-[3%] shadow-2xl"
        >
          {settings.spinImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt=""
              draggable={false}
              src={settings.spinImageUrl}
              className={`h-full w-full object-contain ${isWaiting ? "animate-pulse" : ""}`}
            />
          ) : (
            <Reindeer className={`h-full w-full ${isWaiting ? "animate-pulse" : ""}`} />
          )}
        </span>
        <span
          className="shrink-0 rounded-xl bg-white px-6 py-2 text-2xl font-extrabold"
          aria-live="polite"
        >
          {!hasCategories
            ? "Keine aktiven Kategorien"
            : isWaiting
              ? "Das Rennen läuft..."
              : "Rennen starten"}
        </span>
      </button>
      {!isWaiting && <StackShortcut />}
      {!isWaiting && <UndoButton />}
    </div>
  );
}

function RoundCard({ view }: { view: RoundView }) {
  const session = useGameSession();
  const { pending, send } = useLiveGame();
  const closing = useCloseRound(view);
  const { round, category } = view;

  return (
    // Relative for the map of a "geo" round, which covers the card.
    <div
      className="on-color relative flex h-full flex-col overflow-hidden rounded-3xl border-4 border-white shadow-xl"
      style={{ backgroundColor: cardColor(category.color) }}
    >
      <h1 className="shrink-0 px-4 pt-3 text-2xl font-extrabold">
        {category.label}
      </h1>
      <div className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto p-4 text-center">
        <RoundSummary view={view} />
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 p-3">
        {round.step === "intro" && (
          <Button
            className="h-14 flex-1 text-base font-semibold"
            isDisabled={pending !== null}
            onPress={() => send({ type: "close", roundId: round.id })}
          >
            Überspringen
          </Button>
        )}
        <RoundActions
          view={view}
          closing={closing}
          questionCount={session.questions.filter((q) => q.categoryId === category.id).length}
          className="h-14 flex-1 text-base font-semibold"
          hideAnother={category.kind === "geo"}
        />
      </div>
    </div>
  );
}

/** What the TV shows, in short. */
function RoundSummary({ view }: { view: RoundView }) {
  const { pending, send } = useLiveGame();
  const { round, category, question, isInstructionOnly } = view;

  if (round.step === "intro" && category.kind === "geo") return <GeoIntro view={view} />;
  if (round.step === "intro" || isInstructionOnly) {
    return (
      <div className="my-auto flex flex-col gap-3 text-lg">
        <p>{category.description}</p>
        {category.kind === "draw" && (
          <p className="font-bold">
            Gib das Handy jetzt der Person, die malt: Als Nächstes erscheint hier das Wort.
          </p>
        )}
      </div>
    );
  }

  switch (category.kind) {
    case "letter":
      return <p className="my-auto text-8xl font-bold text-primary">{round.letter}</p>;

    case "photo":
    case "question": {
      const prompt = question?.prompt || parseCategoryConfig("photo", category.config).prompt;
      return (
        <>
          {prompt && <p className="text-lg">{prompt}</p>}
          {question?.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt=""
              draggable={false}
              src={question.imageUrl}
              className="min-h-24 max-w-full flex-1 rounded-lg object-contain"
            />
          )}
          {round.showAnswer && question?.answer && (
            <p className="text-2xl font-bold text-primary">{question.answer}</p>
          )}
          {round.showAnswer && question?.answerUrl && (
            <a
              href={question.answerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-lg text-primary underline"
            >
              Link zur Lösung
            </a>
          )}
        </>
      );
    }

    case "translate":
      return (
        <div className="my-auto flex flex-col items-center gap-3">
          {round.translation ? (
            <Button
              color="primary"
              className="h-20 text-xl font-semibold"
              isLoading={pending === "play"}
              isDisabled={pending !== null}
              startContent={pending !== "play" && <SpeakerWaveIcon className="h-8 w-8" />}
              onPress={() => send({ type: "play", roundId: round.id })}
            >
              Am Fernseher abspielen
            </Button>
          ) : (
            <p className="text-lg text-danger">{round.error}</p>
          )}
          {round.showAnswer && round.translation && (
            <p className="text-2xl font-bold text-primary">{round.translation.answer}</p>
          )}
        </div>
      );

    case "distance":
      return (
        <>
          {/* First, so a folded phone shows it without scrolling. */}
          {round.showAnswer && round.distance !== null && (
            <p className="text-3xl font-bold text-primary">{formatDistance(round.distance)}</p>
          )}
          <PlaceInputs view={view} />
        </>
      );

    case "geo":
      // A new place starts over with the list of names.
      return <GeoSummary key={round.geo.draw} view={view} />;

    default:
      return null;
  }
}

/** The right half: who is there, and which presents were brought. */
function ListPanel() {
  const [tab, setTab] = useState<"people" | "presents">("people");
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-xl">
      <div className="grid shrink-0 grid-cols-2 gap-1 p-1.5" role="tablist">
        {(["people", "presents"] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`h-11 rounded-xl text-lg font-bold ${
              tab === key ? "bg-primary text-white" : "text-default-600"
            }`}
          >
            {key === "people" ? "Teilnehmer" : "Geschenke"}
          </button>
        ))}
      </div>
      {tab === "people" ? <ParticipantsPanel /> : <PresentsPanel />}
    </div>
  );
}

function ParticipantsPanel() {
  const { participants, state, send } = useLiveGame();
  const [name, setName] = useState("");
  // Removing sits behind this switch, so nobody disappears by a stray tap.
  const [isEditing, setIsEditing] = useState(false);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim().slice(0, 60);
    if (!trimmed) return;
    send({ type: "addParticipant", id: crypto.randomUUID(), name: trimmed });
    setName("");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between px-4 py-2">
        <h2 className="text-base text-default-500">Erhaltene Geschenke</h2>
        <Button
          isIconOnly
          variant={isEditing ? "solid" : "light"}
          color={isEditing ? "primary" : "default"}
          className="h-11 w-11"
          aria-label="Teilnehmer bearbeiten"
          aria-pressed={isEditing}
          onPress={() => setIsEditing((v) => !v)}
        >
          <PencilSquareIcon className="h-6 w-6" />
        </Button>
      </div>
      {/* Order of joining, not of gifts: rows must not move under the finger. */}
      <ul className="min-h-0 flex-1 overflow-y-auto border-t border-default-200">
        {participants.length === 0 && (
          <li className="p-4 text-center text-lg text-default-500">Noch keine Teilnehmer</li>
        )}
        {participants.map((p) => (
          <li key={p.id} className="flex items-center gap-2 border-b border-default-100 px-4 py-1.5">
            <span className="min-w-0 flex-1 truncate text-lg font-medium">{p.name}</span>
            {isEditing ? (
              <Button
                isIconOnly
                color="danger"
                variant="flat"
                className="h-12 w-12"
                isDisabled={isInvolved(state.santa.presents, p.id)}
                aria-label={`${p.name} entfernen`}
                onPress={() => send({ type: "removeParticipant", id: p.id })}
              >
                <TrashIcon className="h-6 w-6" />
              </Button>
            ) : (
              <>
                <Button
                  isIconOnly
                  color="danger"
                  variant="flat"
                  className="h-12 w-12"
                  aria-label={`Ein Geschenk weniger für ${p.name}`}
                  isDisabled={p.gifts <= 0}
                  onPress={() => send({ type: "changeGifts", id: p.id, delta: -1 })}
                >
                  <MinusIcon className="h-6 w-6" />
                </Button>
                <span className="w-8 text-center text-xl font-bold">{p.gifts}</span>
                <Button
                  isIconOnly
                  color="primary"
                  className="h-12 w-12"
                  aria-label={`Ein Geschenk mehr für ${p.name}`}
                  onPress={() => send({ type: "changeGifts", id: p.id, delta: 1 })}
                >
                  <PlusIcon className="h-6 w-6" />
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
      {isEditing && (
        <form className="flex shrink-0 gap-2 border-t border-default-200 p-3" onSubmit={add}>
          <Input
            size="lg"
            variant="bordered"
            value={name}
            onValueChange={setName}
            placeholder="Name eingeben"
            aria-label="Neuer Teilnehmer"
            autoComplete="off"
          />
          <Button color="primary" type="submit" className="h-12">
            Hinzufügen
          </Button>
        </form>
      )}
    </div>
  );
}
