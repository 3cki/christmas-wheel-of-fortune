"use client";

import { useState, useTransition } from "react";
import { Button, Card, CardBody, Input } from "@heroui/react";
import { TrashIcon } from "@heroicons/react/24/solid";
import type { GameParticipant } from "@/lib/game-types";
import {
  addParticipantAction,
  removeParticipantAction,
  resetGiftsAction,
  updateParticipantAction,
} from "../actions";
import { ConfirmButton } from "./confirm-button";

export default function ParticipantsEditor({
  sessionId,
  participants,
}: {
  sessionId: string;
  participants: GameParticipant[];
}) {
  const [names, setNames] = useState("");
  const [pending, startTransition] = useTransition();

  const addAll = () => {
    const list = names
      .split(/[\n,]/)
      .map((n) => n.trim())
      .filter(Boolean);
    if (!list.length) return;
    startTransition(async () => {
      for (const name of list) {
        await addParticipantAction(sessionId, crypto.randomUUID(), name);
      }
      setNames("");
    });
  };

  return (
    <Card>
      <CardBody className="flex flex-col gap-3">
        <p className="text-sm text-default-500">
          Teilnehmer und Geschenke werden auch während des Spiels in der Tabelle
          neben dem Rentierrennen gepflegt.
        </p>
        {participants.map((p) => (
          <ParticipantRow key={`${p.id}-${p.name}-${p.gifts}`} participant={p} />
        ))}
        <form
          className="flex gap-2 items-end"
          onSubmit={(e) => {
            e.preventDefault();
            addAll();
          }}
        >
          <Input
            label="Teilnehmer hinzufügen"
            description="Mehrere Namen mit Komma trennen"
            value={names}
            onValueChange={setNames}
          />
          <Button type="submit" color="primary" isLoading={pending} className="mb-6">
            Hinzufügen
          </Button>
        </form>
        {participants.length > 0 && (
          <div>
            <ConfirmButton
              variant="flat"
              color="warning"
              confirmLabel="Zurücksetzen"
              question="Geschenke aller Teilnehmer auf 0 setzen?"
              onConfirm={() => resetGiftsAction(sessionId)}
            >
              Alle Geschenke auf 0
            </ConfirmButton>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function ParticipantRow({ participant }: { participant: GameParticipant }) {
  const [name, setName] = useState(participant.name);
  const [gifts, setGifts] = useState(String(participant.gifts));
  const [pending, startTransition] = useTransition();
  const dirty = name !== participant.name || gifts !== String(participant.gifts);

  return (
    <div className="flex gap-2 items-center">
      <Input size="sm" aria-label="Name" value={name} onValueChange={setName} />
      <Input
        size="sm"
        type="number"
        aria-label="Geschenke"
        className="w-28"
        min={0}
        value={gifts}
        onValueChange={setGifts}
        endContent={<span className="text-xs text-default-400">🎁</span>}
      />
      <Button
        size="sm"
        color="primary"
        variant={dirty ? "solid" : "flat"}
        isDisabled={!dirty || !name.trim()}
        isLoading={pending}
        onPress={() =>
          startTransition(() =>
            updateParticipantAction(participant.id, name, Math.max(0, Math.round(Number(gifts)) || 0))
          )
        }
      >
        Speichern
      </Button>
      <Button
        isIconOnly
        size="sm"
        color="danger"
        variant="flat"
        aria-label={`${participant.name} entfernen`}
        onPress={() => startTransition(() => removeParticipantAction(participant.id))}
      >
        <TrashIcon className="w-4 h-4" />
      </Button>
    </div>
  );
}
