"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { type SantaView, useSanta } from "@/app/hooks/use-santa";
import { PRESENT_COLOR } from "@/lib/card-color";
import { useLiveGame } from "./live-game";
import { BaseModal } from "./ui/base-modal";

/** On the TV, above the track: which present is being played for. */
export function SantaBanner() {
  const { isRunning, phase, current, last, remaining, nameOf } = useSanta();
  if (!isRunning) return null;

  return (
    <div className="mr-auto flex min-w-0 items-center gap-6 rounded-2xl bg-white px-6 py-3 shadow-xl">
      <p className="text-4xl font-bold whitespace-nowrap">
        {phase === "done"
          ? "🎄 Alle Geschenke sind verteilt!"
          : current && `🎁 Geschenk Nr. ${current.number}`}
      </p>
      <div className="min-w-0 text-lg text-default-600">
        {remaining > 0 && <p>{remaining === 1 ? "Das letzte!" : `Noch ${remaining} Geschenke`}</p>}
        {last && (
          <p className="truncate">
            Zuletzt: Nr. {last.number} für {nameOf(last.receiverId)}
          </p>
        )}
      </div>
    </div>
  );
}

const TITLES: Record<SantaView["step"], string> = {
  delivery: "Sonderlieferung!",
  award: "Wer hat gewonnen?",
  result: "Gewonnen!",
};

/** On the TV: deliveries, the question who won, and the winner. */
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

function SantaModalContent({ view: { step, present } }: { view: SantaView }) {
  const { nameOf, isOpenRound } = useSanta();
  const label = `Geschenk Nr. ${present.number}`;

  return (
    <div className="flex flex-col items-center gap-6 py-8 text-center">
      <p className="text-8xl" aria-hidden>
        {step === "delivery" ? "🎅" : step === "award" ? "🎁" : "🎉"}
      </p>
      {step === "award" ? (
        <>
          <p className="text-5xl font-bold text-primary">{label}</p>
          <p className="text-2xl text-default-500">
            {isOpenRound
              ? "Offene Runde: Alle Mitspieler können gewinnen, auch ohne 🎟️."
              : "Gewinnen kann, wer noch ein 🎟️ hat."}
          </p>
        </>
      ) : (
        <>
          <p className="text-7xl font-bold text-primary">
            {nameOf(step === "delivery" ? present.recipientId : present.receiverId)}
          </p>
          <p className="text-3xl">
            {step === "delivery" ? `${label} ist für dich!` : `bekommt ${label}`}
          </p>
        </>
      )}
    </div>
  );
}

function SantaModalActions({ view: { step, present } }: { view: SantaView }) {
  const { contenders } = useSanta();
  const { send, pending } = useLiveGame();
  // The names give away who brought the present, so they stay hidden on the TV
  // unless the winner is picked here instead of on the phone.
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
        contenders.map((p) => (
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
