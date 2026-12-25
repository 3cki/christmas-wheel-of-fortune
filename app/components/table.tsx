"use client";

import { useRef, useState, useMemo } from "react";
import { Button, Input } from "@heroui/react";
import { TrashIcon, MinusIcon, PlusIcon } from "@heroicons/react/24/solid";
import clsx from "clsx";
import type { GameParticipant as Participant } from "@/lib/game-types";
import { isInvolved, isPlayer, winsLeft } from "@/lib/santa";
import { useLiveGame } from "./live-game";

interface ParticipantActions {
  remove: (id: string) => void;
  changeGifts: (id: string, delta: number) => void;
}

// Changes show at once and are saved to the session in the background.
export default function Table() {
  const { participants, state, isSpinning, send } = useLiveGame();
  const { presents } = state.santa;
  const santaProps = (id: string) => ({
    winsLeft: isPlayer(presents, id) ? winsLeft(presents, id) : null,
    canRemove: !isInvolved(presents, id),
  });

  const actions: ParticipantActions = {
    remove: (id) => send({ type: "removeParticipant", id }),
    changeGifts: (id, delta) => send({ type: "changeGifts", id, delta }),
  };

  const add = (name: string) =>
    send({ type: "addParticipant", id: crypto.randomUUID(), name });

  // Sort participants by gifts (descending)
  const sortedParticipants = useMemo(() => {
    return [...participants].sort((a, b) => b.gifts - a.gifts);
  }, [participants]);

  // Split into two columns
  const midpoint = Math.ceil(sortedParticipants.length / 2);
  const leftColumn = sortedParticipants.slice(0, midpoint);
  const rightColumn = sortedParticipants.slice(midpoint);

  return (
    <div
      // The whole track is needed while the reindeer run.
      inert={isSpinning}
      className={clsx(
        "absolute top-24 right-6 bottom-6 my-auto flex h-fit max-h-[calc(100%-7.5rem)] w-[46%] flex-col rounded-3xl bg-white p-4 shadow-xl transition duration-500",
        isSpinning && "translate-x-1/4 opacity-0"
      )}
    >
      {participants.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <p className="text-2xl font-bold">Wer spielt mit?</p>
          <p className="mt-2 text-lg text-default-600">
            Gib unten einen Namen ein, um Teilnehmer hinzuzufügen.
          </p>
        </div>
      ) : (
        <div className="flex gap-4 overflow-y-auto flex-1">
          {/* Left Column */}
          <div className="flex-1">
            <table className="w-full">
              <thead>
                <tr className="border-b-2 border-default-200">
                  <th className="text-left py-2 px-2 w-10">#</th>
                  <th className="text-left py-2 px-2">Name</th>
                  <th></th>
                  <th className="text-center py-2 px-2">Geschenke</th>
                  <th className="w-8"></th>
                </tr>
              </thead>
              <tbody>
                {leftColumn.map((participant, index) => (
                  <ParticipantRow
                    key={participant.id}
                    participant={participant}
                    rank={index + 1}
                    actions={actions}
                    {...santaProps(participant.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Divider */}
          <div className="w-px bg-default-200" />

          {/* Right Column */}
          <div className="flex-1">
            <table className="w-full">
              <thead>
                <tr className="border-b-2 border-default-200">
                  <th className="text-left py-2 px-2 w-10">#</th>
                  <th className="text-left py-2 px-2">Name</th>
                  <th></th>
                  <th className="text-center py-2 px-2">Geschenke</th>
                  <th className="w-8"></th>
                </tr>
              </thead>
              <tbody>
                {rightColumn.map((participant, index) => (
                  <ParticipantRow
                    key={participant.id}
                    participant={participant}
                    rank={midpoint + index + 1}
                    actions={actions}
                    {...santaProps(participant.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <AddParticipantRow onAdd={add} />
    </div>
  );
}

function ParticipantRow({
  participant,
  rank,
  actions,
  winsLeft,
  canRemove,
}: {
  participant: Participant;
  rank: number;
  actions: ParticipantActions;
  /** Presents they can still win, null if they don't play for any. */
  winsLeft: number | null;
  canRemove: boolean;
}) {

  const getRankEmoji = (rank: number) => {
    if (rank === 1) return "🥇";
    if (rank === 2) return "🥈";
    if (rank === 3) return "🥉";
    return rank.toString();
  };

  return (
    <tr
      className={clsx(
        "border-b border-default-100 transition-colors",
        participant.gifts <= 0 && "bg-primary-50"
      )}
    >
      <td className="py-1.5 px-2 text-base w-10">{getRankEmoji(rank)}</td>
      <td className="py-1.5 px-2 font-medium truncate max-w-[100px]">{participant.name}</td>
      <td
        className={clsx("py-1.5 text-sm whitespace-nowrap", winsLeft === 0 && "opacity-40")}
        title={winsLeft === null ? undefined : `Kann noch ${winsLeft} Geschenke gewinnen`}
      >
        {winsLeft !== null && `🎟️${winsLeft}`}
      </td>
      <td className="py-1.5 px-2">
        <div className="flex items-center justify-center gap-1.5">
          <Button
            isIconOnly
            size="sm"
            variant="flat"
            color="danger"
            className="min-w-6 w-6 h-6"
            isDisabled={participant.gifts <= 0}
            onPress={() => actions.changeGifts(participant.id, -1)}
            aria-label={`Decrease gifts for ${participant.name}`}
          >
            <MinusIcon className="h-3.5 w-3.5" />
          </Button>
          <span className="w-6 text-center font-bold">
            {participant.gifts}
          </span>
          <Button
            isIconOnly
            size="sm"
            color="primary"
            className="min-w-6 w-6 h-6"
            onPress={() => actions.changeGifts(participant.id, 1)}
            aria-label={`Increase gifts for ${participant.name}`}
          >
            <PlusIcon className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
      <td className="py-1.5 px-2">
        <Button
          isIconOnly
          size="sm"
          color="danger"
          variant="flat"
          className="min-w-6 w-6 h-6"
          isDisabled={!canRemove}
          onPress={() => actions.remove(participant.id)}
          aria-label={`Remove ${participant.name}`}
        >
          <TrashIcon className="h-3.5 w-3.5" />
        </Button>
      </td>
    </tr>
  );
}

function AddParticipantRow({ onAdd }: { onAdd: (name: string) => void }) {
  const [newParticipantName, setNewParticipantName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newParticipantName.trim()) return;

    onAdd(newParticipantName.trim().slice(0, 60));
    setNewParticipantName("");

    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  return (
    <form className="flex items-center gap-4 mt-4 pt-4 border-t border-default-200" onSubmit={handleSubmit}>
      <Input
        ref={inputRef}
        variant="bordered"
        autoFocus
        value={newParticipantName}
        onChange={(e) => setNewParticipantName(e.target.value)}
        placeholder="Name eingeben"
        aria-label="New participant name"
      />
      <Button color="primary" variant="flat" type="submit">
        Hinzufügen
      </Button>
    </form>
  );
}
