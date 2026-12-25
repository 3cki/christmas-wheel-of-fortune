"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { type SantaView, countLabel, useSanta } from "@/app/hooks/use-santa";
import { PRESENT_COLOR } from "@/lib/card-color";
import { useLiveGame } from "./live-game";
import { BaseModal } from "./ui/base-modal";

/** On the TV, above the track: which present is being played for. */
export function SantaBanner() {
  const { isRunning, phase, current, last, leftForAll, nameOf, numberOf, handoutLabel } = useSanta();
  if (!isRunning) return null;

  return (
    <div className="flex min-w-0 items-center gap-6 rounded-2xl bg-white px-6 py-3 shadow-xl">
      <p className="text-4xl font-bold whitespace-nowrap">
        {phase === "done"
          ? "🎄 Alle Geschenke sind verteilt!"
          : current &&
            (current.recipientId
              ? `🎅 Stapel für ${nameOf(current.recipientId)}`
              : `🎁 Geschenk Nr. ${numberOf(current)}`)}
      </p>
      <div className="min-w-0 text-lg text-default-600">
        {leftForAll > 0 && (
          <p>{leftForAll === 1 ? "Das letzte!" : `Noch ${leftForAll} Geschenke`}</p>
        )}
        {last && <p className="truncate">Zuletzt: {handoutLabel(last)}</p>}
      </div>
    </div>
  );
}

const TITLES: Record<SantaView["step"], string> = {
  delivery: "Bescherung!",
  award: "Wer hat gewonnen?",
  result: "Gewonnen!",
};

/** On the TV: someone's stack, the question who won, and the winner. */
export function SantaModal() {
  const { view } = useSanta();

  // Keep the last step on screen while the modal fades out.
  const [last, setLast] = useState<SantaView | null>(view);
  if (view && (view.step !== last?.step || view.present !== last.present)) setLast(view);
  const shown = view ?? last;
  if (!shown) return null;

  return (
    <BaseModal
      isOpen={view !== null}
      onOpenChange={() => {}}
      hideCloseButton
      title={TITLES[shown.step]}
      color={PRESENT_COLOR}
      footer={<SantaModalActions key={`${shown.step}-${shown.present.id}`} view={shown} />}
    >
      <SantaModalContent view={shown} />
    </BaseModal>
  );
}

function SantaModalContent({ view }: { view: SantaView }) {
  const { step, present } = view;
  const { nameOf, numberOf } = useSanta();
  const label = `Geschenk Nr. ${numberOf(present)}`;

  return (
    <div className="flex flex-col items-center gap-6 py-8 text-center">
      <p className="text-8xl" aria-hidden>
        {step === "delivery" ? "🎅" : step === "award" ? "🎁" : "🎉"}
      </p>
      {step === "award" ? (
        <p className="text-5xl font-bold text-primary">{label}</p>
      ) : (
        <>
          <p className="text-7xl font-bold text-primary">
            {nameOf(step === "delivery" ? present.recipientId : present.receiverId)}
          </p>
          <p className="text-3xl">
            bekommt {view.step === "delivery" ? countLabel(view.stack.length) : label}
          </p>
        </>
      )}
    </div>
  );
}

function SantaModalActions({ view: { step, present } }: { view: SantaView }) {
  const { participants, send, pending } = useLiveGame();
  // Usually the winner is picked on the phone.
  const [isPicking, setIsPicking] = useState(false);
  const isBusy = pending !== null;
  const presentId = present.id;

  if (step === "delivery") {
    return (
      <Button color="primary" isDisabled={isBusy} onPress={() => send({ type: "deliver", presentId })}>
        Übergeben, weiter
      </Button>
    );
  }
  if (step === "result") {
    return (
      <Button color="primary" isDisabled={isBusy} onPress={() => send({ type: "nextPresent" })}>
        Weiter
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button isDisabled={isBusy} onPress={() => send({ type: "award", presentId, winnerId: null })}>
        Niemand, neue Aufgabe
      </Button>
      {isPicking ? (
        participants.map((p) => (
          <Button
            key={p.id}
            color="primary"
            isDisabled={isBusy}
            onPress={() => send({ type: "award", presentId, winnerId: p.id })}
          >
            {p.name}
          </Button>
        ))
      ) : (
        <Button color="primary" onPress={() => setIsPicking(true)}>
          Hier auswählen
        </Button>
      )}
    </div>
  );
}
