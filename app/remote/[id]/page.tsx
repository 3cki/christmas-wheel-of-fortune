import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { loadSession } from "@/lib/data";
import { loadLive } from "@/lib/live-server";
import Remote from "@/app/components/remote";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Fernbedienung · Dreh am Rad" };

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RemotePage({ params }: Props) {
  await requireAdminPage();
  const { id } = await params;
  const session = await loadSession(id);
  if (!session) notFound();
  return <Remote key={session.id} session={session} initial={await loadLive(session.id)} />;
}
