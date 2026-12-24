"use client";

import { useEffect, useRef, useState } from "react";
import { Button, useDraggable } from "@heroui/react";
import { SpeakerWaveIcon } from "@heroicons/react/24/solid";
import { parseCategoryConfig } from "@/lib/game-types";
import { type RoundView, useRound } from "@/app/hooks/use-round";
import { useCloseRound } from "@/app/hooks/use-close-round";
import { useSentenceAudio } from "@/app/hooks/use-sentence-audio";
import { useGameSession } from "./game-context";
import { DrawContent } from "./draw-tv";
import { GeoContent } from "./geo-tv";
import { useLiveGame } from "./live-game";
import { PlaceInputs, formatDistance } from "./place-inputs";
import { RoundActions } from "./round-actions";
import { BaseModal } from "./ui/base-modal";

function CategoryImage({ src }: { src: string }) {
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" className="fixed left-0 h-2/3 w-auto" src={src} />;
}

/** Shows the current round on the TV: the category first, then the challenge. */
export default function QuestionModal() {
  const session = useGameSession();
  const current = useRound();
  const isOpen = current !== null;

  // Keep the last round on screen while the modal fades out.
  const [last, setLast] = useState<RoundView | null>(current);
  if (current && (current.round !== last?.round || current.category !== last.category)) {
    setLast(current);
  }
  const view = current ?? last;
  const closing = useCloseRound(view);

  // useDraggable types its ref as non-null; React fills it on mount.
  const targetRef = useRef<HTMLElement>(null!);
  const { moveProps } = useDraggable({ targetRef, isDisabled: !isOpen, canOverflow: true });

  if (!view) return null;
  const { round, category } = view;
  const isFull = (category.kind === "geo" || category.kind === "draw") && round.step === "challenge";

  return (
    <BaseModal
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) closing.ask();
      }}
      title={category.label}
      color={category.color}
      size={isFull ? "full" : "3xl"}
      // Undoes the shift if the smaller dialog was dragged before.
      contentClassName={isFull ? "transform-none!" : ""}
      modalRef={targetRef}
      headerProps={moveProps}
      footer={
        <RoundActions
          view={view}
          closing={closing}
          questionCount={session.questions.filter((q) => q.categoryId === category.id).length}
        />
      }
    >
      <RoundContent view={view} />
    </BaseModal>
  );
}

function RoundContent({ view }: { view: RoundView }) {
  const { round, category, question, isInstructionOnly } = view;

  if (round.step === "intro") {
    return (
      <div className="flex flex-col gap-8 justify-center items-center">
        <CategoryImage src={category.imageUrl} />
        <p className="text-2xl text-center max-w-lg">{category.description}</p>
      </div>
    );
  }

  if (isInstructionOnly) {
    return (
      <div className="flex flex-col gap-8 justify-center items-center">
        <CategoryImage src={category.imageUrl} />
        <p className="text-6xl font-bold text-primary">Los geht&apos;s!</p>
        <p className="text-xl text-center text-default-500">{category.description}</p>
      </div>
    );
  }

  switch (category.kind) {
    case "letter": {
      const { hint } = parseCategoryConfig("letter", category.config);
      return (
        <div className="flex flex-col gap-8 justify-center items-center">
          <CategoryImage src={category.imageUrl} />
          <p className="text-xl">Euer Buchstabe ist:</p>
          <p className="text-9xl font-bold text-primary">{round.letter}</p>
          {hint && <p className="text-lg text-center text-default-500">{hint}</p>}
        </div>
      );
    }

    case "photo":
    case "question": {
      if (!question) return null;
      const isPhoto = category.kind === "photo";
      const prompt = question.prompt || parseCategoryConfig("photo", category.config).prompt;
      return (
        <div className="flex flex-col gap-6 justify-center items-center">
          {!isPhoto && <CategoryImage src={category.imageUrl} />}
          {prompt && (
            <p className={isPhoto ? "text-xl" : "text-4xl text-center"}>{prompt}</p>
          )}
          {question.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt={prompt || category.label}
              className="max-h-[50vh] w-auto rounded-lg shadow-lg"
              src={question.imageUrl}
            />
          )}
          {round.showAnswer && question.answer && (
            <p className="text-3xl font-bold text-primary text-center">{question.answer}</p>
          )}
          {round.showAnswer && question.answerUrl && (
            <a
              href={question.answerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline text-xl"
            >
              {question.answerUrl.includes("maps.") || question.answerUrl.includes("goo.gl")
                ? "Auf Google Maps ansehen"
                : "Lösung ansehen"}
            </a>
          )}
        </div>
      );
    }

    case "distance": {
      const { prompt } = parseCategoryConfig("distance", category.config);
      return (
        <div className="flex flex-col gap-6 justify-center items-center">
          {prompt && <p className="text-xl">{prompt}</p>}
          <PlaceInputs view={view} />
          {round.showAnswer && round.distance !== null && (
            <div className="flex flex-col items-center gap-2 mt-4">
              <p className="text-lg text-default-500">Luftlinie:</p>
              <p className="text-5xl font-bold text-primary">{formatDistance(round.distance)}</p>
            </div>
          )}
        </div>
      );
    }

    case "geo":
      return <GeoContent view={view} />;

    case "draw":
      return <DrawContent view={view} />;

    case "translate":
      return <TranslateContent view={view} />;

    default:
      return null;
  }
}

function TranslateContent({ view: { round, category } }: { view: RoundView }) {
  const { send, pending } = useLiveGame();
  const { translation } = round;
  const { status, play, stop } = useSentenceAudio(category.id, translation);

  // Read the sentence out whenever someone asks for it, on either screen.
  // Requests from before this page was opened don't count.
  const playedCount = useRef(round.plays);
  useEffect(() => {
    if (round.plays === playedCount.current) return;
    playedCount.current = round.plays;
    play();
  }, [round.plays, play]);

  useEffect(() => stop, [stop]);

  return (
    <div className="flex flex-col gap-8 justify-center items-center py-8">
      <p className="text-xl">Welche Sprache ist das?</p>
      {translation ? (
        <div className="flex flex-col items-center gap-4">
          <Button
            size="lg"
            color="primary"
            isIconOnly
            isLoading={status === "loading" || pending === "play"}
            aria-label="Abspielen"
            onPress={() =>
              // A blocked player needs this very click to start.
              status === "blocked" ? play() : send({ type: "play", roundId: round.id })
            }
            className="h-20 w-20 min-w-0 rounded-full"
          >
            {status !== "loading" && <SpeakerWaveIcon className="h-10 w-10" />}
          </Button>
          <p className="text-lg text-default-500">
            {status === "playing"
              ? "Spielt ab..."
              : status === "blocked"
                ? "Der Browser blockiert den Ton: hier einmal klicken"
                : status === "error"
                  ? "Der Ton konnte nicht geladen werden"
                  : "Klicken zum Abspielen"}
          </p>
        </div>
      ) : (
        <p className="text-lg text-danger">{round.error || "Fehler beim Laden"}</p>
      )}
      {round.showAnswer && translation && (
        <p className="text-3xl font-bold text-primary mt-4">{translation.answer}</p>
      )}
    </div>
  );
}
