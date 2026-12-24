"use client";

import { useState } from "react";
import {
  Button,
  type ButtonProps,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@heroui/react";

/** A button that asks "really?" in a popover before running its action. */
export function ConfirmButton({
  question,
  confirmLabel = "Löschen",
  onConfirm,
  children,
  ...buttonProps
}: ButtonProps & {
  question: string;
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Popover isOpen={open} onOpenChange={setOpen} placement="bottom">
      <PopoverTrigger>
        <Button {...buttonProps}>{children}</Button>
      </PopoverTrigger>
      <PopoverContent className="p-3 flex flex-col gap-2 max-w-xs">
        <p className="text-sm">{question}</p>
        <div className="flex gap-2 justify-end">
          <Button size="sm" variant="flat" onPress={() => setOpen(false)}>
            Abbrechen
          </Button>
          <Button
            size="sm"
            color="danger"
            isLoading={busy}
            onPress={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
                setOpen(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
