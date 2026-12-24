"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { TrashIcon } from "@heroicons/react/24/solid";
import { useSanta } from "@/app/hooks/use-santa";
import { nextNumber } from "@/lib/santa";
import { useLiveGame } from "./live-game";

const NEW_PERSON = "new";
const FIELD =
  "h-12 w-full min-w-0 rounded-xl border-2 border-default-200 bg-white px-3 text-base";

interface PersonChoice {
  /** A participant's id, "" for nobody, or NEW_PERSON with a name typed in. */
  id: string;
  name: string;
}
const NOBODY: PersonChoice = { id: "", name: "" };

/** On the phone: check presents in, start handing them out, see where they went. */
export function PresentsPanel() {
  const { presents, phase, isRunning, remaining, nameOf } = useSanta();
  const { state, send, pending } = useLiveGame();
  const [isResetting, setIsResetting] = useState(false);
  const isBusy = pending !== null || state.round?.open === true;
  const sorted = [...presents].sort((a, b) => a.number - b.number);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CheckInForm />
      <ul className="min-h-0 flex-1 overflow-y-auto border-t border-gray-200">
        {sorted.length === 0 && (
          <li className="p-4 text-center text-lg text-default-500">Noch keine Geschenke</li>
        )}
        {sorted.map((p) => (
          <li key={p.id} className="flex items-center gap-3 border-b border-gray-100 px-4 py-1.5">
            <span className="w-9 shrink-0 text-xl font-bold">{p.number}</span>
            <span className="min-w-0 flex-1 text-base leading-tight">
              <span className="block truncate">
                {p.giverId ? `von ${nameOf(p.giverId)}` : "ohne Absender"}
              </span>
              {p.recipientId && (
                <span className="block truncate font-semibold text-primary">
                  für {nameOf(p.recipientId)}
                </span>
              )}
            </span>
            {p.handout > 0 ? (
              <span className="max-w-[40%] truncate text-base text-success-700">
                ✓ {nameOf(p.receiverId)}
              </span>
            ) : (
              <Button
                isIconOnly
                variant="light"
                color="danger"
                className="h-11 w-11"
                aria-label={`Geschenk ${p.number} löschen`}
                isDisabled={isBusy}
                onPress={() => send({ type: "removePresent", presentId: p.id })}
              >
                <TrashIcon className="h-5 w-5" />
              </Button>
            )}
          </li>
        ))}
      </ul>
      {presents.length > 0 && (
        <div className="flex shrink-0 gap-2 border-t border-gray-200 p-2">
          {!isRunning && (
            <Button
              color="success"
              className="h-12 flex-1 text-base font-semibold text-white"
              isDisabled={isBusy}
              onPress={() => send({ type: "startPresents" })}
            >
              Bescherung starten ({presents.length})
            </Button>
          )}
          {phase === "done" && remaining > 0 && (
            <Button
              color="primary"
              className="h-12 flex-1 text-base font-semibold"
              isDisabled={isBusy}
              onPress={() => send({ type: "nextPresent" })}
            >
              Weiter mit {remaining}
            </Button>
          )}
          {isRunning && !isResetting && (
            <Button
              variant="flat"
              className="h-12 flex-1 text-base"
              isDisabled={isBusy}
              onPress={() => setIsResetting(true)}
            >
              Von vorn beginnen
            </Button>
          )}
          {isRunning && isResetting && (
            <>
              <Button className="h-12 flex-1 text-base" onPress={() => setIsResetting(false)}>
                Abbrechen
              </Button>
              <Button
                color="danger"
                className="h-12 flex-1 text-base font-semibold"
                isDisabled={isBusy}
                onPress={() => {
                  setIsResetting(false);
                  send({ type: "resetPresents" });
                }}
              >
                Alle zurücknehmen
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function CheckInForm() {
  const { presents } = useSanta();
  const { participants, send } = useLiveGame();
  const [giver, setGiver] = useState(NOBODY);
  const [recipient, setRecipient] = useState(NOBODY);
  // Empty means the next free number.
  const [typedNumber, setTypedNumber] = useState("");

  const suggested = nextNumber(presents);
  const number = typedNumber === "" ? suggested : Number(typedNumber);
  const isTaken = presents.some((p) => p.number === number);
  const isValid = Number.isInteger(number) && number >= 1 && number <= 9999 && !isTaken;
  const isComplete = (c: PersonChoice) => c.id !== NEW_PERSON || c.name.trim() !== "";
  // Without a name on it, the giver is needed: they can't win it themselves.
  const canAdd =
    isValid &&
    isComplete(giver) &&
    isComplete(recipient) &&
    (giver.id !== "" || recipient.id !== "");

  /** The person's id. Someone new joins the participants first. */
  const resolve = (choice: PersonChoice, known: { id: string; name: string }[]): string | null => {
    if (choice.id !== NEW_PERSON) return choice.id || null;
    const name = choice.name.trim().slice(0, 60);
    const same = known.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (same) return same.id;
    const id = crypto.randomUUID();
    known.push({ id, name });
    send({ type: "addParticipant", id, name });
    return id;
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdd) return;
    const known = participants.map(({ id, name }) => ({ id, name }));
    const giverId = resolve(giver, known);
    const recipientId = resolve(recipient, known);
    send({ type: "addPresent", id: crypto.randomUUID(), number, giverId, recipientId });
    // The giver stays, for people who bring several.
    setGiver({ id: giverId ?? "", name: "" });
    setRecipient(NOBODY);
    setTypedNumber("");
  };

  return (
    <form className="flex shrink-0 flex-col gap-2 px-3 pb-2" onSubmit={add}>
      <div className="grid grid-cols-2 gap-2">
        <PersonField label="Von wem?" value={giver} onChange={setGiver} />
        <PersonField label="Ohne Namen" value={recipient} onChange={setRecipient} prefix="Für " />
      </div>
      <div className="flex gap-2">
        <input
          className={`${FIELD} max-w-24 ${isTaken ? "border-danger" : ""}`}
          inputMode="numeric"
          aria-label="Nummer auf dem Aufkleber"
          aria-invalid={isTaken}
          placeholder={`Nr. ${suggested}`}
          value={typedNumber}
          onChange={(e) => setTypedNumber(e.target.value.replace(/\D/g, "").slice(0, 4))}
        />
        <Button
          type="submit"
          color="primary"
          className="h-12 flex-1 text-base font-semibold"
          isDisabled={!canAdd}
        >
          {isTaken ? "Nummer vergeben" : `Geschenk ${number} eintragen`}
        </Button>
      </div>
    </form>
  );
}

function PersonField({
  label,
  value,
  onChange,
  prefix = "",
}: {
  label: string;
  value: PersonChoice;
  onChange: (choice: PersonChoice) => void;
  prefix?: string;
}) {
  const { participants } = useLiveGame();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {/* The phone's own picker is the quickest for a long list of names. */}
      <select
        className={FIELD}
        aria-label={prefix ? "Name auf dem Geschenk" : label}
        value={value.id}
        onChange={(e) => onChange({ id: e.target.value, name: "" })}
      >
        <option value="">{label}</option>
        <option value={NEW_PERSON}>+ Neue Person</option>
        {participants.map((p) => (
          <option key={p.id} value={p.id}>
            {prefix}
            {p.name}
          </option>
        ))}
      </select>
      {value.id === NEW_PERSON && (
        <input
          className={FIELD}
          autoFocus
          autoComplete="off"
          maxLength={60}
          placeholder="Name"
          aria-label={prefix ? "Name der beschenkten Person" : "Name der schenkenden Person"}
          value={value.name}
          onChange={(e) => onChange({ id: NEW_PERSON, name: e.target.value })}
        />
      )}
    </div>
  );
}
