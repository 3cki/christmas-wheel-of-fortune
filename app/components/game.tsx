"use client";

import { useEffect, useMemo } from "react";
import { Button, useDisclosure } from "@heroui/react";
import Link from "next/link";
import {
  ArrowsPointingOutIcon,
  ArrowsPointingInIcon,
  Cog6ToothIcon,
} from "@heroicons/react/24/solid";
import { FullScreen, useFullScreenHandle } from "react-full-screen";
import { useGameStore } from "@/app/state/game-store";
import { buildWheelSlices, type GameSession } from "@/lib/game-types";
import { GameSessionProvider } from "./game-context";

import Table from "./table";
import Wheel from "./Wheel";
import QuestionModal from "./question-modal";
import InfoModal from "./info-modal";
import SnowAnimation from "./snow-animation";

export default function Game({ session }: { session: GameSession }) {
  const { isSpinning, selectedSlice, reset } = useGameStore();
  const { isOpen, onOpen, onOpenChange } = useDisclosure();
  const fullScreen = useFullScreenHandle();
  const slices = useMemo(() => buildWheelSlices(session), [session]);
  const { settings } = session;

  // Fresh spin state for each session screen.
  useEffect(() => reset, [reset]);

  // Open the modal when a spin completes.
  useEffect(() => {
    if (!isSpinning && selectedSlice) {
      onOpen();
    }
  }, [isSpinning, selectedSlice, onOpen]);

  const category = selectedSlice
    ? session.categories.find((c) => c.id === selectedSlice.categoryId)
    : undefined;

  return (
    <GameSessionProvider value={session}>
      <FullScreen handle={fullScreen}>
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
              onPress={() => {
                if (fullScreen.active) {
                  fullScreen.exit();
                } else {
                  fullScreen.enter();
                }
              }}
              aria-label={fullScreen.active ? "Vollbild beenden" : "Vollbild"}
            >
              {fullScreen.active ? (
                <ArrowsPointingInIcon className="w-6 h-6" />
              ) : (
                <ArrowsPointingOutIcon className="w-6 h-6" />
              )}
            </Button>
          </header>

          <main className="flex items-center justify-between gap-8">
            {slices.length > 0 ? (
              <Wheel slices={slices} />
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

          <QuestionModal isOpen={isOpen} onOpenChange={onOpenChange} category={category} />
        </div>
        {settings.snow && <SnowAnimation />}
      </FullScreen>
    </GameSessionProvider>
  );
}
