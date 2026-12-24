"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Button,
  Card,
  CardBody,
  Chip,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Input,
  Switch,
  Tab,
  Tabs,
  Textarea,
} from "@heroui/react";
import { ArrowDownIcon, ArrowUpIcon } from "@heroicons/react/24/solid";
import {
  CATEGORY_KINDS,
  CATEGORY_KIND_HELP,
  CATEGORY_KIND_LABELS,
  type GameSession,
  type SessionSettings,
  kindHasQuestions,
} from "@/lib/game-types";
import {
  addCategoryAction,
  deleteCategoryAction,
  moveCategoryAction,
  saveSessionAction,
  setActiveSessionAction,
  setCategoryEnabledAction,
} from "../actions";
import { ConfirmButton } from "./confirm-button";
import { ImageField } from "./image-field";
import ParticipantsEditor from "./participants-editor";

export default function SessionEditor({
  session,
  questionCounts,
  isActive,
}: {
  session: GameSession;
  questionCounts: Record<string, number>;
  isActive: boolean;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin" className="text-default-500 hover:underline">
          ← Sessions
        </Link>
        <h1 className="text-2xl font-bold flex-1">{session.name}</h1>
        {isActive ? (
          <Chip color="success" variant="flat">
            Aktive Session
          </Chip>
        ) : (
          <Button
            variant="flat"
            isLoading={pending}
            onPress={() => startTransition(() => setActiveSessionAction(session.id))}
          >
            Als aktiv setzen
          </Button>
        )}
        <Button as={Link} href={`/play/${session.id}`} color="primary">
          Spielen
        </Button>
        <Button as={Link} href={`/remote/${session.id}`} variant="flat">
          Fernbedienung
        </Button>
      </div>

      <Tabs aria-label="Session" variant="underlined" size="lg">
        <Tab key="categories" title="Kategorien">
          <CategoriesTab session={session} questionCounts={questionCounts} />
        </Tab>
        <Tab key="settings" title="Einstellungen">
          <SettingsTab session={session} />
        </Tab>
        <Tab key="participants" title="Teilnehmer">
          <ParticipantsEditor sessionId={session.id} participants={session.participants} />
        </Tab>
      </Tabs>
    </>
  );
}

function CategoriesTab({
  session,
  questionCounts,
}: {
  session: GameSession;
  questionCounts: Record<string, number>;
}) {
  const [pending, startTransition] = useTransition();
  const enabledCount = session.categories.filter((c) => c.enabled).length;

  return (
    <Card>
      <CardBody className="flex flex-col gap-3">
        <p className="text-sm text-default-500">
          Aktive Kategorien erscheinen auf dem Rad, jede{" "}
          {session.settings.sliceRepeat}× ({enabledCount * session.settings.sliceRepeat}{" "}
          Felder). Die Reihenfolge hier ist die Reihenfolge auf dem Rad.
        </p>
        {session.categories.map((c, index) => (
          <div
            key={c.id}
            className="flex flex-wrap items-center gap-3 border border-default-200 rounded-lg p-3"
          >
            <div className="flex flex-col gap-1">
              <Button
                isIconOnly
                size="sm"
                variant="light"
                isDisabled={index === 0 || pending}
                aria-label="Nach oben"
                onPress={() => startTransition(() => moveCategoryAction(c.id, -1))}
              >
                <ArrowUpIcon className="w-4 h-4" />
              </Button>
              <Button
                isIconOnly
                size="sm"
                variant="light"
                isDisabled={index === session.categories.length - 1 || pending}
                aria-label="Nach unten"
                onPress={() => startTransition(() => moveCategoryAction(c.id, 1))}
              >
                <ArrowDownIcon className="w-4 h-4" />
              </Button>
            </div>
            <span
              className="w-8 h-8 rounded-full shrink-0 border border-default-300"
              style={{ backgroundColor: c.color }}
            />
            <div className="flex-1 min-w-40">
              <Link
                href={`/admin/sessions/${session.id}/categories/${c.id}`}
                className="font-semibold hover:underline"
              >
                {c.label}
              </Link>
              <p className="text-sm text-default-500">
                {CATEGORY_KIND_LABELS[c.kind]}
                {kindHasQuestions(c.kind) && ` · ${questionCounts[c.id] ?? 0} Fragen`}
              </p>
            </div>
            <Switch
              size="sm"
              isSelected={c.enabled}
              onValueChange={(v) => startTransition(() => setCategoryEnabledAction(c.id, v))}
            >
              Auf dem Rad
            </Switch>
            <Button
              as={Link}
              href={`/admin/sessions/${session.id}/categories/${c.id}`}
              size="sm"
              variant="flat"
            >
              Bearbeiten
            </Button>
            <ConfirmButton
              size="sm"
              variant="flat"
              color="danger"
              question={`Kategorie „${c.label}“ und ihre Fragen löschen?`}
              onConfirm={() => deleteCategoryAction(c.id)}
            >
              Löschen
            </ConfirmButton>
          </div>
        ))}
        <div>
          <Dropdown>
            <DropdownTrigger>
              <Button color="primary" isLoading={pending}>
                Kategorie hinzufügen
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              aria-label="Art der Kategorie"
              onAction={(key) =>
                startTransition(() =>
                  addCategoryAction(session.id, key as (typeof CATEGORY_KINDS)[number])
                )
              }
            >
              {CATEGORY_KINDS.map((kind) => (
                <DropdownItem key={kind} description={CATEGORY_KIND_HELP[kind]}>
                  {CATEGORY_KIND_LABELS[kind]}
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
        </div>
      </CardBody>
    </Card>
  );
}

function SettingsTab({ session }: { session: GameSession }) {
  const [name, setName] = useState(session.name);
  const [s, setS] = useState<SessionSettings>(session.settings);
  const [rulesText, setRulesText] = useState(session.settings.rules.join("\n"));
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const set = <K extends keyof SessionSettings>(key: K, value: SessionSettings[K]) =>
    setS((prev) => ({ ...prev, [key]: value }));

  const save = () => {
    setMessage(null);
    startTransition(async () => {
      const rules = rulesText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      const result = await saveSessionAction(session.id, name, { ...s, rules });
      setMessage(
        result.ok ? { ok: true, text: "Gespeichert." } : { ok: false, text: result.error }
      );
    });
  };

  return (
    <Card>
      <CardBody>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <h2 className="font-semibold text-lg">Allgemein</h2>
          <Input label="Name der Session (nur im Admin)" value={name} onValueChange={setName} />
          <Input
            label="Titel (Browser-Tab beim Spielen)"
            value={s.title}
            onValueChange={(v) => set("title", v)}
          />

          <h2 className="font-semibold text-lg mt-2">Spielregeln</h2>
          <Input
            label="Überschrift des Regel-Fensters"
            value={s.rulesTitle}
            onValueChange={(v) => set("rulesTitle", v)}
          />
          <Textarea
            label="Regeln (eine pro Zeile)"
            minRows={5}
            value={rulesText}
            onValueChange={setRulesText}
            description="Leer lassen, um den Regel-Knopf auszublenden."
          />

          <h2 className="font-semibold text-lg mt-2">Rad</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              type="number"
              label="Drehdauer (Sekunden)"
              min={1}
              max={20}
              step={0.5}
              value={String(s.spinDurationMs / 1000)}
              onValueChange={(v) => set("spinDurationMs", Math.round(Number(v) * 1000) || 0)}
            />
            <Input
              type="number"
              label="Wie oft jede Kategorie auf dem Rad steht"
              min={1}
              max={6}
              value={String(s.sliceRepeat)}
              onValueChange={(v) => set("sliceRepeat", Math.round(Number(v)) || 0)}
            />
          </div>
          <ImageField
            label="Bild in der Radmitte"
            value={s.spinImageUrl}
            onChange={(v) => set("spinImageUrl", v)}
          />

          <h2 className="font-semibold text-lg mt-2">Aussehen</h2>
          <div className="flex flex-wrap gap-6 items-center">
            <ColorInput
              label="Hintergrund oben"
              value={s.backgroundFrom}
              onChange={(v) => set("backgroundFrom", v)}
            />
            <ColorInput
              label="Hintergrund unten"
              value={s.backgroundTo}
              onChange={(v) => set("backgroundTo", v)}
            />
            <Switch isSelected={s.snow} onValueChange={(v) => set("snow", v)}>
              Schneefall
            </Switch>
          </div>

          {message && (
            <p className={message.ok ? "text-success text-sm" : "text-danger text-sm"}>
              {message.text}
            </p>
          )}
          <div>
            <Button type="submit" color="primary" isLoading={pending}>
              Speichern
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

export function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#000000"}
        onChange={(e) => onChange(e.target.value)}
        className="w-10 h-10 rounded cursor-pointer border border-default-300"
      />
      {label}
    </label>
  );
}
