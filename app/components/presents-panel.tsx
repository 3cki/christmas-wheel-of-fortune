"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { MinusIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/solid";
import { useSanta } from "@/app/hooks/use-santa";
import { MAX_PRESENTS, isForAll } from "@/lib/santa";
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
  const { presents, phase, isRunning, remaining, nameOf, numberOf } = useSanta();
  const { state, send, pending } = useLiveGame();
  const [isResetting, setIsResetting] = useState(false);
  const isBusy = pending !== null || state.round?.open === true;
  // Stacks together, then the presents without a name that were won.
  const named = presents
    .filter((p) => !isForAll(p))
    .sort((a, b) => nameOf(a.recipientId).localeCompare(nameOf(b.recipientId), "de"));
  const won = presents
    .filter((p) => isForAll(p) && p.handout > 0)
    .sort((a, b) => a.handout - b.handout);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* All of it scrolls: folded, the forms alone fill the screen. */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <CountField isDisabled={isBusy} />
        <CheckInForm />
        <ul className="border-t border-default-200">
          {named.length === 0 && won.length === 0 && (
            <li className="p-4 text-center text-lg text-default-500">
              Noch keine Geschenke mit Namen
            </li>
          )}
          {named.map((p) => (
            <li key={p.id} className="flex items-center gap-3 border-b border-default-100 px-4 py-1.5">
              <span className="min-w-0 flex-1 text-base leading-tight">
                <span className="block truncate font-semibold text-primary">
                  für {nameOf(p.recipientId)}
                </span>
                {p.giverId && <span className="block truncate">von {nameOf(p.giverId)}</span>}
              </span>
              {p.handout > 0 ? (
                <span className="text-base text-success-700">✓ übergeben</span>
              ) : (
                <Button
                  isIconOnly
                  variant="light"
                  color="danger"
                  className="h-11 w-11"
                  aria-label={`Geschenk für ${nameOf(p.recipientId)} löschen`}
                  isDisabled={isBusy}
                  onPress={() => send({ type: "removePresent", presentId: p.id })}
                >
                  <TrashIcon className="h-5 w-5" />
                </Button>
              )}
            </li>
          ))}
          {won.map((p) => (
            <li key={p.id} className="flex gap-3 border-b border-default-100 px-4 py-2 text-base">
              <span className="flex-1">Nr. {numberOf(p)}</span>
              <span className="truncate text-success-700">✓ {nameOf(p.receiverId)}</span>
            </li>
          ))}
        </ul>
      </div>
      {presents.length > 0 && (
        <div className="flex shrink-0 gap-2 border-t border-default-200 p-2">
          {!isRunning && (
            <Button
              color="success"
              className="h-12 flex-1 text-base font-semibold"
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

/** How many presents without a name there are. Nobody has to say who brought them. */
function CountField({ isDisabled }: { isDisabled: boolean }) {
  const { presents } = useSanta();
  const { send } = useLiveGame();
  const forAll = presents.filter(isForAll);
  const handedOut = forAll.filter((p) => p.handout > 0).length;
  const count = forAll.length;
  // What is being typed, until the field is left.
  const [typed, setTyped] = useState<string | null>(null);

  const save = (next: number) => {
    setTyped(null);
    const allowed = Math.min(MAX_PRESENTS, Math.max(handedOut, next));
    if (allowed !== count) send({ type: "setPresentCount", count: allowed });
  };

  return (
    <form
      className="flex shrink-0 items-center gap-2 px-3 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (typed) save(Number(typed));
      }}
    >
      <span className="min-w-0 flex-1 text-lg leading-tight font-semibold">Ohne Namen</span>
      <Button
        isIconOnly
        color="danger"
        variant="flat"
        className="h-12 w-12"
        aria-label="Ein Geschenk ohne Namen weniger"
        isDisabled={isDisabled || count <= handedOut}
        onPress={() => save(count - 1)}
      >
        <MinusIcon className="h-6 w-6" />
      </Button>
      <input
        className="h-12 w-16 rounded-xl border-2 border-default-200 bg-white text-center text-xl font-bold"
        inputMode="numeric"
        aria-label="Anzahl der Geschenke ohne Namen"
        disabled={isDisabled}
        value={typed ?? count}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setTyped(e.target.value.replace(/\D/g, "").slice(0, 3))}
        onBlur={() => (typed ? save(Number(typed)) : setTyped(null))}
      />
      <Button
        isIconOnly
        color="primary"
        className="h-12 w-12"
        aria-label="Ein Geschenk ohne Namen mehr"
        isDisabled={isDisabled || presents.length >= MAX_PRESENTS}
        onPress={() => save(count + 1)}
      >
        <PlusIcon className="h-6 w-6" />
      </Button>
    </form>
  );
}

/** Adds a present with a name on to that person's stack. */
function CheckInForm() {
  const { participants, send } = useLiveGame();
  const [giver, setGiver] = useState(NOBODY);
  const [recipient, setRecipient] = useState(NOBODY);

  const isComplete = (c: PersonChoice) => c.id !== NEW_PERSON || c.name.trim() !== "";
  const canAdd = recipient.id !== "" && isComplete(recipient) && isComplete(giver);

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
    const recipientId = resolve(recipient, known);
    if (!recipientId) return;
    const giverId = resolve(giver, known);
    send({ type: "addPresent", id: crypto.randomUUID(), giverId, recipientId });
    // The recipient stays, for the next present on their stack.
    setRecipient({ id: recipientId, name: "" });
    setGiver(NOBODY);
  };

  return (
    <form className="flex shrink-0 flex-col gap-2 px-3 pb-2" onSubmit={add}>
      <div className="grid grid-cols-2 gap-2">
        <PersonField label="Für wen?" value={recipient} onChange={setRecipient} />
        <PersonField label="Von wem? (optional)" value={giver} onChange={setGiver} />
      </div>
      <Button
        type="submit"
        color="primary"
        className="h-12 text-base font-semibold"
        isDisabled={!canAdd}
      >
        Geschenk mit Namen eintragen
      </Button>
    </form>
  );
}

function PersonField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: PersonChoice;
  onChange: (choice: PersonChoice) => void;
}) {
  const { participants } = useLiveGame();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {/* The phone's own picker is the quickest for a long list of names. */}
      <select
        className={FIELD}
        aria-label={label}
        value={value.id}
        onChange={(e) => onChange({ id: e.target.value, name: "" })}
      >
        <option value="">{label}</option>
        <option value={NEW_PERSON}>+ Neue Person</option>
        {participants.map((p) => (
          <option key={p.id} value={p.id}>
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
          aria-label={`${label} Name`}
          value={value.name}
          onChange={(e) => onChange({ id: NEW_PERSON, name: e.target.value })}
        />
      )}
    </div>
  );
}
