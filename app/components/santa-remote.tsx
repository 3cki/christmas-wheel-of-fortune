"use client";

import { Button } from "@heroui/react";
import { ArrowUturnLeftIcon } from "@heroicons/react/24/solid";
import { type SantaView, countLabel, useSanta } from "@/app/hooks/use-santa";
import { rankGuesses } from "@/lib/geo";
import { PRESENT_COLOR, cardColor } from "@/lib/card-color";
import { useLiveGame } from "./live-game";

const BIG_BUTTON = "h-14 flex-1 text-base font-semibold";

/** Takes the last handout back, for a slip of the finger. */
export function UndoButton() {
  const { last, handoutLabel } = useSanta();
  const { send, pending } = useLiveGame();
  if (!last) return null;
  return (
    <Button
      variant="flat"
      className="h-11 max-w-full on-sky shrink-0 text-base"
      startContent={<ArrowUturnLeftIcon className="h-5 w-5 shrink-0" />}
      isDisabled={pending !== null}
      onPress={() => send({ type: "undoHandout", presentId: last.id })}
    >
      <span className="truncate">
        Zurück: {handoutLabel(last)}
      </span>
    </Button>
  );
}

/** Hands over the stack that is up without a challenge. */
export function StackShortcut() {
  const { phase, current, stack } = useSanta();
  const { send, pending } = useLiveGame();
  if (phase !== "present" || !current || !stack) return null;
  return (
    <Button
      variant="flat"
      className="on-sky h-11 shrink-0 text-base"
      isDisabled={pending !== null}
      onPress={() => send({ type: "deliver", presentId: current.id })}
    >
      Ohne Aufgabe übergeben
    </Button>
  );
}

/** On the phone: hand over a stack, pick the winner, go on. */
export function SantaCard({ view }: { view: SantaView }) {
  const { step, present } = view;
  const { nameOf, numberOf } = useSanta();
  const { state, participants, send, pending } = useLiveGame();
  // After a "geo" round the closest guess stands out. The host still decides.
  const closestId = state.round && rankGuesses(state.round.geo).at(0)?.participantId;
  const isBusy = pending !== null;
  const presentId = present.id;
  const receiver = nameOf(step === "delivery" ? present.recipientId : present.receiverId);

  return (
    <div
      className="on-color flex h-full flex-col overflow-hidden rounded-3xl border-4 border-white shadow-xl"
      style={{ backgroundColor: cardColor(PRESENT_COLOR) }}
    >
      <h1 className="shrink-0 px-4 pt-3 text-2xl font-extrabold">
        {step === "delivery" && "🎅 Bescherung"}
        {step === "award" && `Wer gewinnt Nr. ${numberOf(present)}?`}
        {step === "result" && "🎉 Gewonnen"}
      </h1>

      {step === "award" ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <div className="grid grid-cols-2 gap-2">
            {participants.map((p) => (
              <Button
                key={p.id}
                color="primary"
                className="h-14 justify-between text-lg font-semibold"
                isDisabled={isBusy}
                onPress={() => send({ type: "award", presentId, winnerId: p.id })}
              >
                <span className="truncate">
                  {p.id === closestId && "📍 "}
                  {p.name}
                </span>
                <span className="shrink-0 text-base font-normal">🎁 {p.gifts}</span>
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-y-auto p-4 text-center">
          <p className="text-4xl font-bold text-primary">{receiver}</p>
          <p className="text-xl">
            {view.step === "delivery"
              ? countLabel(view.stack.length)
              : `Geschenk Nr. ${numberOf(present)}`}
          </p>
          <UndoButton />
        </div>
      )}

      <div className="flex shrink-0 gap-2 p-3">
        {step !== "result" && (
          <Button
            className={BIG_BUTTON}
            isLoading={pending === "award"}
            isDisabled={isBusy}
            onPress={() => send({ type: "award", presentId, winnerId: null })}
          >
            {step === "award" ? "Niemand, neue Aufgabe" : "Neue Aufgabe"}
          </Button>
        )}
        {step === "delivery" && (
          <Button
            color="primary"
            className={BIG_BUTTON}
            isLoading={pending === "deliver"}
            isDisabled={isBusy}
            onPress={() => send({ type: "deliver", presentId })}
          >
            Übergeben, weiter
          </Button>
        )}
        {step === "result" && (
          <Button
            color="primary"
            className={BIG_BUTTON}
            isLoading={pending === "nextPresent"}
            isDisabled={isBusy}
            onPress={() => send({ type: "nextPresent" })}
          >
            Weiter
          </Button>
        )}
      </div>
    </div>
  );
}
