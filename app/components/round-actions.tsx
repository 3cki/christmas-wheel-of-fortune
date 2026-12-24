"use client";

import { Button } from "@heroui/react";
import type { CloseRound } from "@/app/hooks/use-close-round";
import type { RoundView } from "@/app/hooks/use-round";
import { useLiveGame } from "./live-game";

const REVEAL_LABELS = {
  photo: "Lösung zeigen",
  question: "Lösung zeigen",
  translate: "Sprache zeigen",
  distance: "Entfernung zeigen",
  geo: "Auflösen",
  draw: "Lösung zeigen",
} as const;

const ANOTHER_LABELS = {
  letter: "Neuer Buchstabe",
  photo: "Anderes Foto",
  question: "Andere Frage",
  translate: "Andere Sprache",
  distance: "Neu starten",
  geo: "Neuer Ort",
  draw: "Anderes Wort",
} as const;

function lookup(labels: Partial<Record<string, string>>, kind: string): string | undefined {
  return labels[kind];
}

/** The buttons that move a round along, the same on the TV and the remote. */
export function RoundActions({
  view,
  closing,
  questionCount,
  className,
  hideAnother = false,
}: {
  view: RoundView;
  closing: CloseRound;
  questionCount: number;
  /** Extra classes for every button (the remote makes them bigger). */
  className?: string;
  /** The remote has its own buttons for the next place of a "geo" round. */
  hideAnother?: boolean;
}) {
  const { send, pending } = useLiveGame();
  const { round, category, question, isInstructionOnly } = view;
  const { kind } = category;
  const roundId = round.id;
  const isBusy = pending !== null;

  if (round.step === "intro") {
    return (
      <Button
        color="primary"
        className={className}
        isLoading={pending === "challenge"}
        isDisabled={isBusy}
        onPress={() => send({ type: "challenge", roundId })}
      >
        {isInstructionOnly ? "Los geht's!" : "Aufgabe zeigen"}
      </Button>
    );
  }

  if (closing.isConfirming) {
    return (
      <>
        <Button
          className={className}
          isLoading={pending === "close"}
          isDisabled={isBusy}
          onPress={closing.close}
        >
          Runde beenden
        </Button>
        {/* Last, where "Fertig" was, so a double tap doesn't end the round. */}
        <Button color="primary" className={className} onPress={closing.cancel}>
          Weiterspielen
        </Button>
      </>
    );
  }

  const hasAnswer =
    kind === "translate"
      ? round.translation !== null
      : kind === "distance"
        ? round.distance !== null
        : kind === "geo"
          ? round.geo.spot !== null
          : kind === "draw"
            ? round.drawing.strokes.length > 0
            : Boolean(question?.answer || question?.answerUrl);
  // Another one would throw away the pins or the drawing.
  const isUnderway =
    !round.showAnswer && (round.geo.guesses.length > 0 || round.drawing.strokes.length > 0);
  const canDrawAnother =
    !hideAnother &&
    !isInstructionOnly &&
    !isUnderway && (kind === "photo" || kind === "question" ? questionCount > 1 : true);
  const nothingToRestart = kind === "distance" && !round.places[0] && !round.places[1];

  return (
    <>
      {hasAnswer && !round.showAnswer && (
        <Button
          className={className}
          isLoading={pending === "reveal"}
          isDisabled={isBusy}
          onPress={() => send({ type: "reveal", roundId })}
        >
          {lookup(REVEAL_LABELS, kind)}
        </Button>
      )}
      {canDrawAnother && (
        <Button
          color="secondary"
          className={className}
          isLoading={pending === "another"}
          isDisabled={isBusy || nothingToRestart}
          onPress={() => send({ type: "another", roundId })}
        >
          {lookup(ANOTHER_LABELS, kind)}
        </Button>
      )}
      <Button
        color="primary"
        className={className}
        isLoading={pending === "close"}
        isDisabled={isBusy}
        onPress={closing.ask}
      >
        Fertig
      </Button>
    </>
  );
}
