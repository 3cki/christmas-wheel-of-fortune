"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  Chip,
  Input,
  Select,
  SelectItem,
} from "@heroui/react";
import {
  createSessionAction,
  deleteSessionAction,
  setActiveSessionAction,
} from "../actions";
import { ConfirmButton } from "./confirm-button";

interface Row {
  id: string;
  name: string;
  createdAt: string;
  categoryCount: number;
  participantCount: number;
}

export default function SessionList({
  sessions,
  activeId,
}: {
  sessions: Row[];
  activeId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [source, setSource] = useState<string>("template");
  const [withParticipants, setWithParticipants] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const create = () => {
    setError(null);
    startTransition(async () => {
      const result = await createSessionAction({
        name,
        source:
          source === "template"
            ? { type: "template" }
            : source === "empty"
              ? { type: "empty" }
              : { type: "copy", sessionId: source, withParticipants },
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setName("");
      router.push(`/admin/sessions/${result.id}`);
    });
  };

  return (
    <>
      <Card>
        <CardHeader className="text-xl font-semibold">Sessions</CardHeader>
        <CardBody className="flex flex-col gap-3">
          {sessions.length === 0 && (
            <p className="text-default-500">
              Noch keine Session. Lege unten die erste an, am einfachsten mit den
              Beispielinhalten.
            </p>
          )}
          {sessions.map((s) => {
            const isActive = s.id === activeId;
            return (
              <div
                key={s.id}
                className="flex flex-wrap items-center gap-3 border border-default-200 rounded-lg p-3"
              >
                <div className="flex-1 min-w-48">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/admin/sessions/${s.id}`}
                      className="font-semibold text-lg hover:underline"
                    >
                      {s.name}
                    </Link>
                    {isActive && (
                      <Chip color="success" size="sm" variant="flat">
                        Aktiv
                      </Chip>
                    )}
                  </div>
                  <p className="text-sm text-default-500">
                    {s.categoryCount} Kategorien · {s.participantCount} Teilnehmer ·
                    angelegt {new Date(s.createdAt).toLocaleDateString("de-DE")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button as={Link} href={`/play/${s.id}`} size="sm" color="primary">
                    Spielen
                  </Button>
                  <Button as={Link} href={`/remote/${s.id}`} size="sm" variant="flat">
                    Fernbedienung
                  </Button>
                  <Button as={Link} href={`/admin/sessions/${s.id}`} size="sm" variant="flat">
                    Bearbeiten
                  </Button>
                  {!isActive && (
                    <Button
                      size="sm"
                      variant="flat"
                      onPress={() => startTransition(() => setActiveSessionAction(s.id))}
                    >
                      Als aktiv setzen
                    </Button>
                  )}
                  <ConfirmButton
                    size="sm"
                    variant="flat"
                    color="danger"
                    question={`Session „${s.name}“ mit allen Kategorien, Fragen und Teilnehmern löschen?`}
                    onConfirm={() => deleteSessionAction(s.id)}
                  >
                    Löschen
                  </ConfirmButton>
                </div>
              </div>
            );
          })}
          <p className="text-sm text-default-500">
            Die aktive Session öffnet sich auf der Startseite. Jede Session hat
            außerdem einen eigenen Link über „Spielen“.
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="text-xl font-semibold">Neue Session</CardHeader>
        <CardBody>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              create();
            }}
          >
            <Input
              label="Name"
              placeholder="z. B. Weihnachtsfeier 2026"
              value={name}
              onValueChange={setName}
              isRequired
            />
            <Select
              label="Inhalt"
              selectedKeys={[source]}
              onSelectionChange={(keys) => {
                const key = Array.from(keys)[0];
                if (key) setSource(String(key));
              }}
            >
              {[
                { key: "template", label: "Beispielinhalte (die bisherigen 6 Kategorien)" },
                { key: "empty", label: "Leer" },
                ...sessions.map((s) => ({ key: s.id, label: `Kopie von „${s.name}“` })),
              ].map((o) => (
                <SelectItem key={o.key}>{o.label}</SelectItem>
              ))}
            </Select>
            {source !== "template" && source !== "empty" && (
              <Checkbox isSelected={withParticipants} onValueChange={setWithParticipants}>
                Teilnehmer übernehmen (Geschenke auf 0)
              </Checkbox>
            )}
            {error && <p className="text-danger text-sm">{error}</p>}
            <div>
              <Button type="submit" color="primary" isLoading={pending}>
                Session anlegen
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </>
  );
}
