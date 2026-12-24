"use client";

import { useMemo } from "react";
import { Button } from "@heroui/react";
import Link from "next/link";
import {
  ArrowsPointingOutIcon,
  ArrowsPointingInIcon,
  Cog6ToothIcon,
} from "@heroicons/react/24/solid";
import type { GameSession } from "@/lib/game-types";
import type { LiveSnapshot } from "@/lib/live";
import { useFullscreen } from "@/app/hooks/use-fullscreen";
import { useWakeLock } from "@/app/hooks/use-wake-lock";
import { LiveGameProvider } from "./live-game";

import Table from "./table";
import ChristmasTree from "./christmas-tree";
import QuestionModal from "./question-modal";
import InfoModal from "./info-modal";
import SnowAnimation from "./snow-animation";

/** The big screen: shows the running game and can control it too. */
export default function Game({
  session,
  initial,
}: {
  session: GameSession;
  initial: LiveSnapshot;
}) {
  const fullscreen = useFullscreen();
  const categories = useMemo(() => session.categories.filter((c) => c.enabled), [session]);
  const { settings } = session;
  useWakeLock();

  return (
    <LiveGameProvider session={session} initial={initial}>
      <div
        className="h-screen flex flex-col items-center justify-between screen"
        style={{
          backgroundImage: `linear-gradient(to bottom, ${settings.backgroundFrom}, ${settings.backgroundTo})`,
        }}
      >
        <header className="w-full flex items-center justify-end gap-4 p-4">
          <Button
            as={Link}
            href={`/admin/sessions/${session.id}`}
            isIconOnly
            aria-label="Admin"
          >
            <Cog6ToothIcon className="w-6 h-6" />
          </Button>
          {settings.rules.length > 0 && <InfoModal />}
          <Button
            isIconOnly
            onPress={fullscreen.toggle}
            aria-label={fullscreen.isActive ? "Vollbild beenden" : "Vollbild"}
          >
            {fullscreen.isActive ? (
              <ArrowsPointingInIcon className="w-6 h-6" />
            ) : (
              <ArrowsPointingOutIcon className="w-6 h-6" />
            )}
          </Button>
        </header>

        <main className="flex min-h-0 w-full flex-1 items-center justify-between gap-8 px-4">
          {categories.length > 0 ? (
            <ChristmasTree categories={categories} />
          ) : (
            <div className="w-3/5 text-white text-2xl text-center">
              Diese Session hat noch keine aktiven Kategorien.{" "}
              <Link className="underline" href={`/admin/sessions/${session.id}`}>
                Im Admin anlegen
              </Link>
            </div>
          )}
          <Table />
        </main>

        <footer />

        <QuestionModal />
      </div>
      {settings.snow && <SnowAnimation />}
    </LiveGameProvider>
  );
}
