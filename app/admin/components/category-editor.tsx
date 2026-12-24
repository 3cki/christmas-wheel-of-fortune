"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Chip,
  Input,
  Select,
  SelectItem,
  Switch,
  Textarea,
} from "@heroui/react";
import { TrashIcon } from "@heroicons/react/24/solid";
import {
  CATEGORY_KIND_HELP,
  CATEGORY_KIND_LABELS,
  type CategoryConfigMap,
  type GameCategory,
  type GameQuestion,
  type Language,
  kindHasQuestions,
  parseCategoryConfig,
} from "@/lib/game-types";
import type { GeoArea } from "@/lib/geo";
import type { LivePlace } from "@/lib/live";
import { useGoogleMapsLoaded } from "@/app/components/providers/google-maps-provider";
import { PlacesAutocomplete } from "@/app/components/ui/places-autocomplete";
import { saveCategoryAction } from "../actions";
import { ImageField } from "./image-field";
import { ColorInput } from "./settings-form";

type EditableQuestion = Omit<GameQuestion, "id" | "categoryId"> & {
  id?: string;
  key: string;
};

export default function CategoryEditor({
  sessionId,
  sessionName,
  category,
  questions,
}: {
  sessionId: string;
  sessionName: string;
  category: GameCategory;
  questions: GameQuestion[];
}) {
  const [label, setLabel] = useState(category.label);
  const [color, setColor] = useState(category.color);
  const [description, setDescription] = useState(category.description);
  const [imageUrl, setImageUrl] = useState(category.imageUrl);
  const [enabled, setEnabled] = useState(category.enabled);
  const [config, setConfig] = useState<Record<string, unknown>>(() =>
    parseCategoryConfig(category.kind, category.config)
  );
  const [items, setItems] = useState<EditableQuestion[]>(() =>
    questions.map((q) => ({ ...q, key: q.id }))
  );
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const save = () => {
    setMessage(null);
    // Entries left completely empty are dropped instead of saved.
    const kept = items.filter((q) => q.prompt || q.imageUrl || q.answer || q.answerUrl);
    setItems(kept);
    startTransition(async () => {
      const result = await saveCategoryAction(category.id, {
        label,
        color,
        description,
        imageUrl,
        enabled,
        config,
        questions: kept.map(({ id, prompt, imageUrl, answer, answerUrl }) => ({
          id,
          prompt,
          imageUrl,
          answer,
          answerUrl,
        })),
      });
      if (result.ok) {
        const ids = result.questionIds ?? [];
        setItems((prev) => prev.map((q, i) => ({ ...q, id: ids[i] ?? q.id })));
      }
      setMessage(
        result.ok ? { ok: true, text: "Gespeichert." } : { ok: false, text: result.error }
      );
    });
  };

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/admin/sessions/${sessionId}`} className="text-white hover:underline">
          ← {sessionName}
        </Link>
        <h1 className="text-3xl font-extrabold text-white flex-1">{label || "Kategorie"}</h1>
        <Button type="submit" color="secondary" isLoading={pending}>
          Speichern
        </Button>
      </div>
      {message && (
        <p className={`on-sky w-fit rounded-xl px-3 py-1 text-sm ${message.ok ? "text-success" : "text-danger"}`}>
          {message.text}
        </p>
      )}

      <Card>
        <CardHeader className="flex flex-col items-start">
          <span className="font-semibold text-lg">{CATEGORY_KIND_LABELS[category.kind]}</span>
          <span className="text-sm text-default-500">{CATEGORY_KIND_HELP[category.kind]}</span>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-4 items-center">
            <Input
              label="Name auf dem Schlitten"
              className="max-w-sm"
              value={label}
              onValueChange={setLabel}
              isRequired
            />
            <ColorInput label="Farbe" value={color} onChange={setColor} />
            <Switch isSelected={enabled} onValueChange={setEnabled}>
              Im Rennen
            </Switch>
          </div>
          <Textarea
            label="Beschreibung (wird vor der Aufgabe gezeigt)"
            minRows={3}
            value={description}
            onValueChange={setDescription}
          />
          <ImageField
            label="Bild neben der Beschreibung"
            value={imageUrl}
            onChange={setImageUrl}
          />
        </CardBody>
      </Card>

      <KindSettings kind={category.kind} config={config} setConfig={setConfig} />

      {kindHasQuestions(category.kind) && (
        <QuestionsEditor kind={category.kind} items={items} setItems={setItems} />
      )}

      <div>
        <Button type="submit" color="primary" isLoading={pending}>
          Speichern
        </Button>
      </div>
    </form>
  );
}

function KindSettings({
  kind,
  config,
  setConfig,
}: {
  kind: GameCategory["kind"];
  config: Record<string, unknown>;
  setConfig: (updater: (prev: Record<string, unknown>) => Record<string, unknown>) => void;
}) {
  const set = (key: string, value: unknown) => setConfig((prev) => ({ ...prev, [key]: value }));

  if (kind === "letter") {
    const c = config as CategoryConfigMap["letter"];
    return (
      <Card>
        <CardHeader className="font-semibold text-lg">Buchstaben</CardHeader>
        <CardBody className="flex flex-col gap-4">
          <Input
            label="Mögliche Buchstaben"
            value={c.letters}
            onValueChange={(v) => set("letters", v.toUpperCase().replace(/\s/g, ""))}
            description="Schwierige Buchstaben wie Q, X und Y einfach weglassen."
          />
          <Input
            label="Hinweis unter dem Buchstaben"
            value={c.hint}
            onValueChange={(v) => set("hint", v)}
            placeholder="Stadt - Land - Weihnachten"
          />
        </CardBody>
      </Card>
    );
  }

  if (kind === "photo" || kind === "question") {
    const c = config as CategoryConfigMap["photo"];
    return (
      <Card>
        <CardHeader className="font-semibold text-lg">Aufgabe</CardHeader>
        <CardBody>
          <Input
            label="Standard-Frage (wenn eine Frage keine eigene hat)"
            value={c.prompt}
            onValueChange={(v) => set("prompt", v)}
          />
        </CardBody>
      </Card>
    );
  }

  if (kind === "distance") {
    const c = config as CategoryConfigMap["distance"];
    return (
      <Card>
        <CardHeader className="font-semibold text-lg">Aufgabe</CardHeader>
        {/* The search results hang below the field and must not be cut off. */}
        <CardBody className="flex flex-col gap-4 overflow-visible">
          <Input label="Frage" value={c.prompt} onValueChange={(v) => set("prompt", v)} />
          <h3 className="font-semibold">Zufällige Orte ({c.places.length})</h3>
          <p className="text-sm text-default-500">
            Daraus zieht der Würfel im Spiel. Ohne Orte gibt es keinen Würfel.
          </p>
          <PlaceList places={c.places} onChange={(places) => set("places", places)} />
        </CardBody>
      </Card>
    );
  }

  if (kind === "geo") {
    return <GeoSettings config={config as CategoryConfigMap["geo"]} setConfig={setConfig} />;
  }

  if (kind === "draw") {
    const c = config as CategoryConfigMap["draw"];
    return (
      <Card>
        <CardHeader className="font-semibold text-lg">Wörter</CardHeader>
        <CardBody>
          <Textarea
            label="Ein Wort pro Zeile"
            minRows={8}
            maxRows={20}
            value={c.words.join("\n")}
            onValueChange={(v) => set("words", v.split("\n"))}
            description="Ohne Wörter nimmt das Spiel seine eigene Weihnachtsliste."
          />
        </CardBody>
      </Card>
    );
  }

  if (kind === "translate") {
    const c = config as CategoryConfigMap["translate"];
    const setLanguages = (languages: Language[]) => set("languages", languages);
    return (
      <Card>
        <CardHeader className="font-semibold text-lg">Übersetzung</CardHeader>
        <CardBody className="flex flex-col gap-4">
          <div className="flex gap-4">
            <Textarea
              label="Satz, der übersetzt und vorgelesen wird"
              value={c.sentence}
              onValueChange={(v) => set("sentence", v)}
            />
            <Input
              label="Sprache des Satzes"
              className="w-40"
              value={c.sourceLanguage}
              onValueChange={(v) => set("sourceLanguage", v)}
              description="z. B. de"
            />
          </div>
          <p className="text-sm text-default-500">
            Sprachen, aus denen zufällig gewählt wird. Code = Google-Übersetzer-Code
            (z. B. „fr“), Stimme = Google-Text-to-Speech-Code (z. B. „fr-FR“).
          </p>
          {c.languages.map((lang, i) => (
            <div key={i} className="flex gap-2 items-center">
              <Input
                size="sm"
                aria-label="Code"
                className="w-24"
                value={lang.code}
                onValueChange={(v) =>
                  setLanguages(c.languages.map((l, j) => (j === i ? { ...l, code: v } : l)))
                }
              />
              <Input
                size="sm"
                aria-label="Name"
                value={lang.name}
                onValueChange={(v) =>
                  setLanguages(c.languages.map((l, j) => (j === i ? { ...l, name: v } : l)))
                }
              />
              <Input
                size="sm"
                aria-label="Stimme"
                className="w-32"
                value={lang.ttsCode}
                onValueChange={(v) =>
                  setLanguages(c.languages.map((l, j) => (j === i ? { ...l, ttsCode: v } : l)))
                }
              />
              <Button
                isIconOnly
                size="sm"
                variant="flat"
                color="danger"
                aria-label="Sprache entfernen"
                onPress={() => setLanguages(c.languages.filter((_, j) => j !== i))}
              >
                <TrashIcon className="w-4 h-4" />
              </Button>
            </div>
          ))}
          <div>
            <Button
              size="sm"
              variant="flat"
              onPress={() => setLanguages([...c.languages, { code: "", name: "", ttsCode: "" }])}
            >
              Sprache hinzufügen
            </Button>
          </div>
        </CardBody>
      </Card>
    );
  }

  return null;
}

/** Places as chips to remove, and a search to add more. */
function PlaceList({
  places,
  near,
  onChange,
}: {
  places: LivePlace[];
  near?: GeoArea;
  onChange: (places: LivePlace[]) => void;
}) {
  const isLoaded = useGoogleMapsLoaded();
  return (
    <>
      <ul className="flex flex-wrap gap-2">
        {places.map((place, i) => (
          <li key={`${place.name}-${i}`}>
            <Chip variant="flat" onClose={() => onChange(places.filter((_, j) => j !== i))}>
              {place.name}
            </Chip>
          </li>
        ))}
      </ul>
      {isLoaded && (
        <PlacesAutocomplete
          // Starts empty again after each place.
          key={places.length}
          label="Ort hinzufügen"
          near={near}
          onPlaceSelect={(place) => onChange([...places, place])}
        />
      )}
    </>
  );
}

function GeoSettings({
  config,
  setConfig,
}: {
  config: CategoryConfigMap["geo"];
  setConfig: (updater: (prev: Record<string, unknown>) => Record<string, unknown>) => void;
}) {
  const isLoaded = useGoogleMapsLoaded();
  const set = (patch: Partial<CategoryConfigMap["geo"]>) =>
    setConfig((prev) => ({ ...prev, ...patch }));
  return (
    <Card>
      <CardHeader className="font-semibold text-lg">Aufgabe</CardHeader>
      {/* The list of places hangs below the search and must not be cut off. */}
      <CardBody className="flex flex-col gap-4 overflow-visible">
        <Input label="Frage" value={config.prompt} onValueChange={(prompt) => set({ prompt })} />
        <Select
          label="Welche Orte kommen von selbst?"
          className="max-w-md"
          description="Auf der Fernbedienung lässt sich jede Runde auch etwas anderes wählen oder ein eigener Ort eingeben."
          selectedKeys={[config.source]}
          onSelectionChange={(keys) => {
            const key = Array.from(keys)[0];
            if (key === "popular" || key === "random") set({ source: key });
          }}
        >
          <SelectItem key="popular">Bekannte Orte aus der Liste</SelectItem>
          <SelectItem key="random">Irgendwo im Umkreis</SelectItem>
        </Select>

        <Input
          type="number"
          label="Zeit zum Tippen in Sekunden"
          className="max-w-md"
          min={0}
          max={3600}
          value={String(config.timeLimit)}
          onValueChange={(v) => set({ timeLimit: Number(v) })}
          description="Für jede Person, ab dem Moment, in dem sie die Karte öffnet. 0 = ohne Zeitlimit."
        />

        <h3 className="font-semibold">Bekannte Orte ({config.places.length})</h3>
        <PlaceList places={config.places} near={config} onChange={(places) => set({ places })} />

        <h3 className="font-semibold">Umkreis für „Irgendwo“</h3>
        <p className="text-sm text-default-500">
          Mitte: <b>{config.areaName}</b>
        </p>
        {isLoaded && (
          <PlacesAutocomplete
            label="Andere Mitte suchen"
            value={config.areaName}
            onPlaceSelect={({ name, lat, lng }) => set({ areaName: name, lat, lng })}
          />
        )}
        <Input
          type="number"
          label="Radius in km"
          className="max-w-xs"
          min={0.5}
          max={1000}
          step="any"
          value={String(config.radiusKm || "")}
          onValueChange={(v) => set({ radiusKm: Number(v) })}
          description="10 km um das Brandenburger Tor bleibt innerhalb von Berlin."
        />
      </CardBody>
    </Card>
  );
}

function QuestionsEditor({
  kind,
  items,
  setItems,
}: {
  kind: GameCategory["kind"];
  items: EditableQuestion[];
  setItems: (updater: (prev: EditableQuestion[]) => EditableQuestion[]) => void;
}) {
  const update = (key: string, patch: Partial<EditableQuestion>) =>
    setItems((prev) => prev.map((q) => (q.key === key ? { ...q, ...patch } : q)));
  const isPhoto = kind === "photo";

  return (
    <Card>
      <CardHeader className="font-semibold text-lg">
        {isPhoto ? "Fotos" : "Fragen"} ({items.length})
      </CardHeader>
      <CardBody className="flex flex-col gap-4">
        {items.length === 0 && (
          <p className="text-default-500 text-sm">
            Noch keine Einträge. Ohne Einträge zeigt die Kategorie nur ihre Beschreibung.
          </p>
        )}
        {items.map((q, i) => (
          <div key={q.key} className="border border-default-200 rounded-lg p-3 flex flex-col gap-2">
            <div className="flex justify-between items-center">
              <span className="text-sm font-semibold text-default-500">#{i + 1}</span>
              <Button
                isIconOnly
                size="sm"
                variant="flat"
                color="danger"
                aria-label="Eintrag entfernen"
                onPress={() => setItems((prev) => prev.filter((x) => x.key !== q.key))}
              >
                <TrashIcon className="w-4 h-4" />
              </Button>
            </div>
            {isPhoto && (
              <ImageField label="Foto" value={q.imageUrl} onChange={(v) => update(q.key, { imageUrl: v })} />
            )}
            <Textarea
              size="sm"
              minRows={1}
              label={isPhoto ? "Frage (optional)" : "Frage"}
              value={q.prompt}
              onValueChange={(v) => update(q.key, { prompt: v })}
            />
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                size="sm"
                label="Lösung"
                value={q.answer}
                onValueChange={(v) => update(q.key, { answer: v })}
              />
              <Input
                size="sm"
                label="Lösungs-Link (optional, z. B. Google Maps)"
                value={q.answerUrl}
                onValueChange={(v) => update(q.key, { answerUrl: v })}
              />
            </div>
            {!isPhoto && (
              <ImageField
                label="Bild (optional)"
                value={q.imageUrl}
                onChange={(v) => update(q.key, { imageUrl: v })}
              />
            )}
          </div>
        ))}
        <div>
          <Button
            variant="flat"
            onPress={() =>
              setItems((prev) => [
                ...prev,
                {
                  key: crypto.randomUUID(),
                  prompt: "",
                  imageUrl: "",
                  answer: "",
                  answerUrl: "",
                },
              ])
            }
          >
            {isPhoto ? "Foto hinzufügen" : "Frage hinzufügen"}
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
