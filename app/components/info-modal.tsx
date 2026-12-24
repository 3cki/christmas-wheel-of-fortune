"use client";

import { Button, useDisclosure } from "@heroui/react";
import { BaseModal } from "./ui/base-modal";
import { useGameSession } from "./game-context";

export default function InfoModal() {
  const { isOpen, onOpen, onOpenChange } = useDisclosure();
  const { settings } = useGameSession();

  return (
    <>
      <Button className="on-sky" onPress={onOpen}>{settings.rulesTitle}</Button>
      <BaseModal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        title={settings.rulesTitle}
        size="4xl"
      >
        <div className="flex flex-col gap-8 text-2xl">
          {settings.rules.map((rule, i) => (
            <p key={i}>{rule}</p>
          ))}
        </div>
      </BaseModal>
    </>
  );
}
