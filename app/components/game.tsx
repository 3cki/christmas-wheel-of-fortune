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
import { Backdrop } from "./backdrop";
import { RaceButton, RaceTrack } from "./reindeer-race";
import QuestionModal from "./question-modal";
import InfoModal from "./info-modal";
import { SantaBanner, SantaModal } from "./santa-screen";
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
      <div className="h-screen overflow-hidden">
        {/* The race zooms this at the end. */}
        <div data-stage className="relative h-screen origin-top-left overflow-hidden">
          <Backdrop horizon="track" from={settings.backgroundFrom} to={settings.backgroundTo} />
          <header className="relative z-10 w-full flex items-center justify-end gap-4 p-4">
            <div className="mr-auto flex min-w-0 items-center gap-4">
              <SantaBanner />
              {categories.length > 0 && <RaceButton />}
            </div>
            <Button
              as={Link}
              href={`/admin/sessions/${session.id}`}
              isIconOnly
              className="on-sky"
              aria-label="Admin"
            >
              <Cog6ToothIcon className="w-6 h-6" />
            </Button>
            {settings.rules.length > 0 && <InfoModal />}
            <Button
              isIconOnly
              className="on-sky"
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

          <main>
            {categories.length > 0 ? (
              <RaceTrack categories={categories} />
            ) : (
              <p className="absolute top-1/2 left-0 w-1/2 p-8 text-center text-2xl">
                Diese Session hat noch keine aktiven Kategorien.{" "}
                <Link className="underline" href={`/admin/sessions/${session.id}`}>
                  Im Admin anlegen
                </Link>
              </p>
            )}
            <Table />
          </main>

          <QuestionModal />
          <SantaModal />
        </div>
      </div>
      {settings.snow && <SnowAnimation />}
    </LiveGameProvider>
  );
}
