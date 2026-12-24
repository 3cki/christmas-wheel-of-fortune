"use client";

import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
} from "@heroui/react";
import clsx from "clsx";
import { cardColor } from "@/lib/card-color";
import { ReactNode, RefObject, HTMLAttributes } from "react";

interface BaseModalProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: string;
  /** Fills the dialog, for example with the colour of a category. */
  color?: string;
  size?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "5xl" | "full";
  isDismissable?: boolean;
  hideCloseButton?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  headerProps?: HTMLAttributes<HTMLElement>;
  modalRef?: RefObject<HTMLElement | null>;
  contentClassName?: string;
}

export function BaseModal({
  isOpen,
  onOpenChange,
  title,
  color,
  size = "3xl",
  isDismissable = false,
  hideCloseButton = false,
  children,
  footer,
  headerProps,
  modalRef,
  contentClassName,
}: BaseModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      size={size}
      isDismissable={isDismissable}
      hideCloseButton={hideCloseButton}
      isKeyboardDismissDisabled={hideCloseButton}
      backdrop="opaque"
      ref={modalRef}
    >
      <ModalContent
        className={clsx("rounded-[28px]", color && "on-color border-[6px] border-white", contentClassName)}
        style={color ? { backgroundColor: cardColor(color) } : undefined}
      >
        {(onClose) => (
          <>
            <ModalHeader
              className={clsx("flex flex-col gap-1", color ? "text-5xl font-extrabold" : "text-3xl font-bold")}
              {...headerProps}
            >
              {title}
            </ModalHeader>
            <ModalBody>{children}</ModalBody>
            <ModalFooter>
              {footer ?? (
                <Button color="primary" onPress={onClose}>
                  Schliessen
                </Button>
              )}
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}
