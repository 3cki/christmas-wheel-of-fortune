"use client";

import { useState, useTransition } from "react";
import { Button, Card, CardBody, Input, Switch, Textarea } from "@heroui/react";
import type { GameSession, SessionSettings } from "@/lib/game-types";
import { saveSessionAction } from "../actions";
import { ImageField } from "./image-field";

/** The session settings, used in the admin and on the remote control. */
export function SettingsForm({ session }: { session: GameSession }) {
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
              label="Felder pro Kategorie"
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
