"use client";

import { Button } from "@heroui/react";
import { ArrowUturnLeftIcon } from "@heroicons/react/24/solid";
import { type SantaView, useSanta } from "@/app/hooks/use-santa";
import { rankGuesses } from "@/lib/geo";
import { winsLeft } from "@/lib/santa";
import { PRESENT_COLOR, cardColor } from "@/lib/card-color";
import { useLiveGame } from "./live-game";

const BIG_BUTTON = "h-14 flex-1 text-base font-semibold";

/** Takes the last handout back, for a slip of the finger. */
export function UndoButton() {
  const { last, nameOf } = useSanta();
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
        Zurück: Nr. {last.number} für {nameOf(last.receiverId)}
      </span>
    </Button>
  );
}

/** With one person left who can win, the present can go to them right away. */
export function SoleContender() {
  const { phase, current, contenders } = useSanta();
  const { send, pending } = useLiveGame();
  if (phase !== "present" || !current || contenders.length !== 1) return null;
  const [person] = contenders;
  return (
    <Button
      color="primary"
      className="h-12 max-w-full shrink-0 text-base font-semibold"
      isDisabled={pending !== null}
      onPress={() => send({ type: "award", presentId: current.id, winnerId: person.id })}
    >
      <span className="truncate">Direkt an {person.name}</span>
    </Button>
  );
}

/** On the phone: hand over a delivery, pick the winner, go on. */
export function SantaCard({ view: { step, present } }: { view: SantaView }) {
  const { nameOf, contenders, presents, isOpenRound } = useSanta();
  const { state, send, pending } = useLiveGame();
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
        {step === "delivery" && "🎅 Sonderlieferung"}
        {step === "award" && `Wer gewinnt Nr. ${present.number}?`}
        {step === "result" && "🎉 Gewonnen"}
      </h1>

      {step === "award" ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {isOpenRound && (
            <p className="pb-2 text-center text-base text-default-500">
              Offene Runde: alle außer {nameOf(present.giverId)}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            {contenders.map((p) => (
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
                {!isOpenRound && (
                  <span className="shrink-0 text-base font-normal">
                    🎟️{winsLeft(presents, p.id)}
                  </span>
                )}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-y-auto p-4 text-center">
          <p className="text-4xl font-bold text-primary">{receiver}</p>
          <p className="text-xl">Geschenk Nr. {present.number}</p>
          {present.giverId && (
            <p className="text-lg text-default-500">von {nameOf(present.giverId)}</p>
          )}
          <UndoButton />
        </div>
      )}

      <div className="flex shrink-0 gap-2 p-3">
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
        {step === "award" && (
          <Button
            className={BIG_BUTTON}
            isLoading={pending === "award"}
            isDisabled={isBusy}
            onPress={() => send({ type: "award", presentId, winnerId: null })}
          >
            Niemand, neue Aufgabe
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
