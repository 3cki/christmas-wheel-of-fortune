"use client";

import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
} from "@heroui/react";
import { ReactNode, RefObject, HTMLAttributes } from "react";

interface BaseModalProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: string;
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
  size = "3xl",
  isDismissable = false,
  hideCloseButton = false,
  children,
  footer,
  headerProps,
  modalRef,
  contentClassName = "",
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
      <ModalContent className={`border border-dotted border-red-400 border-8 rounded-xl ${contentClassName}`}>
        {(onClose) => (
          <>
            <ModalHeader
              className="flex flex-col gap-1 text-2xl"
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
