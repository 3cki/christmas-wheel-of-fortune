import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { isUuid } from "@/lib/data";
import { Backdrop } from "@/app/components/backdrop";
import LookAround from "@/app/components/look-around";

export const metadata: Metadata = {
  title: "Mitraten · Dreh am Rad",
  robots: { index: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** Opened by guests through the QR code on the TV. Public, see proxy.ts. */
export default async function LookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  return (
    <>
      <Backdrop />
      <LookAround sessionId={id} />
    </>
  );
}
