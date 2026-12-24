"use client";

import { useState, useTransition } from "react";
import { Button, Switch } from "@heroui/react";
import { AdjustmentsHorizontalIcon, Cog6ToothIcon } from "@heroicons/react/24/solid";
import { setCategoryEnabledAction } from "@/app/admin/actions";
import { SettingsForm } from "@/app/admin/components/settings-form";
import { useRound } from "@/app/hooks/use-round";
import { type NextSpin, RANDOM_SPIN, spinCandidates } from "@/lib/live";
import { useGameSession } from "./game-context";
import { useLiveGame } from "./live-game";

/**
 * The game half of the remote, with buttons above the round to steer the next
 * spin and to change the settings. Their panels stay in this half instead of
 * opening a modal, which would sit across the hinge of a foldable phone.
 */
export function RemoteControls({ children }: { children: React.ReactNode }) {
  const [panel, setPanel] = useState<"next" | "settings" | null>(null);
  const isRoundShown = useRound() !== null;
  const { isSpinning } = useLiveGame();
  const close = () => setPanel(null);

  if (panel === "settings") return <SettingsPanel onClose={close} />;
  if (isRoundShown) return children;
  if (panel === "next") return <NextSpinPanel onClose={close} />;
  // The race gets the whole half.
  if (isSpinning) return children;

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex shrink-0 items-center gap-2">
        <Button
          className="h-12 min-w-0 flex-1 justify-start on-sky text-base font-semibold"
          startContent={<AdjustmentsHorizontalIcon className="h-6 w-6 shrink-0" />}
          onPress={() => setPanel("next")}
        >
          <span className="truncate">
            Nächste Runde: <NextSpinSummary />
          </span>
        </Button>
        <Button
          isIconOnly
          className="h-12 w-12 on-sky"
          aria-label="Einstellungen"
          onPress={() => setPanel("settings")}
        >
          <Cog6ToothIcon className="h-6 w-6" />
        </Button>
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}

function NextSpinSummary() {
  const { categories } = useGameSession();
  const { next } = useLiveGame().state;
  const enabled = categories.filter((c) => c.enabled);
  const candidates = spinCandidates(categories, next);

  if (candidates.length === enabled.length) return "Zufall";
  if (candidates.some((c) => c.id === next.only)) return candidates[0].label;
  const excluded = enabled.filter((c) => !candidates.includes(c));
  return `ohne ${excluded.map((c) => c.label).join(", ")}`;
}

function Panel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-xl">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-default-200 px-4 py-2">
        <h2 className="text-xl font-bold">{title}</h2>
        <Button color="primary" className="h-11 text-base font-semibold" onPress={onClose}>
          Fertig
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}

/** One category comes next, or some don't. Both count for a single spin. */
function NextSpinPanel({ onClose }: { onClose: () => void }) {
  const { categories } = useGameSession();
  const { state, pending, send } = useLiveGame();
  const { next } = state;
  const enabled = categories.filter((c) => c.enabled);
  const set = (value: NextSpin) => send({ type: "setNext", ...value });

  const toggleOnly = (id: string) => {
    if (next.only === id) return set(RANDOM_SPIN);
    set({ only: id, exclude: [] });
    onClose();
  };
  const isExcluded = (id: string) => next.only === null && next.exclude.includes(id);
  const included = enabled.filter((c) => !isExcluded(c.id));
  const toggleExclude = (id: string) =>
    set({
      only: null,
      exclude: isExcluded(id)
        ? next.exclude.filter((other) => other !== id)
        : [...enabled.filter((c) => isExcluded(c.id)).map((c) => c.id), id],
    });

  return (
    <Panel title="Nächste Runde" onClose={onClose}>
      <p className="px-4 pt-3 text-base text-default-500">
        Gilt nur für die nächste Runde. Der Fernseher verrät nichts.
      </p>
      <ul>
        {enabled.map((c) => (
          <li
            key={c.id}
            className="flex flex-wrap items-center gap-2 border-b border-default-100 px-4 py-2"
          >
            <span
              aria-hidden
              className="h-5 w-5 shrink-0 rounded-full"
              style={{ backgroundColor: c.color }}
            />
            <span className="min-w-32 flex-1 text-lg font-medium">{c.label}</span>
            <div className="flex gap-2">
              <Button
                className="h-11 text-base"
                color="primary"
                variant={next.only === c.id ? "solid" : "flat"}
                aria-pressed={next.only === c.id}
                aria-label={`${c.label} als Nächstes`}
                isDisabled={pending !== null}
                onPress={() => toggleOnly(c.id)}
              >
                Als Nächstes
              </Button>
              <Button
                className="h-11 text-base"
                color="danger"
                variant={isExcluded(c.id) ? "solid" : "flat"}
                aria-pressed={isExcluded(c.id)}
                aria-label={`${c.label} auslassen`}
                // One category has to stay in the race.
                isDisabled={pending !== null || (included.length === 1 && !isExcluded(c.id))}
                onPress={() => toggleExclude(c.id)}
              >
                Auslassen
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <div className="p-4">
        <Button
          fullWidth
          variant="flat"
          className="h-12 text-base font-semibold"
          isDisabled={pending !== null || (next.only === null && next.exclude.length === 0)}
          onPress={() => set(RANDOM_SPIN)}
        >
          Wieder Zufall
        </Button>
      </div>
    </Panel>
  );
}

function SettingsPanel({ onClose }: { onClose: () => void }) {
  const session = useGameSession();
  const [pending, startTransition] = useTransition();

  return (
    <Panel title="Einstellungen" onClose={onClose}>
      <div className="flex flex-col gap-3 p-4">
        <h3 className="text-lg font-semibold">Kategorien im Rennen</h3>
        {session.categories.map((c) => (
          <Switch
            key={c.id}
            size="lg"
            isSelected={c.enabled}
            isDisabled={pending}
            onValueChange={(v) => startTransition(() => setCategoryEnabledAction(c.id, v))}
          >
            {c.label}
          </Switch>
        ))}
      </div>
      <SettingsForm session={session} />
    </Panel>
  );
}
