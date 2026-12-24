"use client";

import { useTransition } from "react";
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
  Switch,
  Tab,
  Tabs,
} from "@heroui/react";
import { ArrowDownIcon, ArrowUpIcon } from "@heroicons/react/24/solid";
import {
  CATEGORY_KINDS,
  CATEGORY_KIND_HELP,
  CATEGORY_KIND_LABELS,
  type GameSession,
  kindHasQuestions,
} from "@/lib/game-types";
import {
  addCategoryAction,
  deleteCategoryAction,
  moveCategoryAction,
  setActiveSessionAction,
  setCategoryEnabledAction,
} from "../actions";
import { ConfirmButton } from "./confirm-button";
import ParticipantsEditor from "./participants-editor";
import { SettingsForm } from "./settings-form";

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
          <SettingsForm session={session} />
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
