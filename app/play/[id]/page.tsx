import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { loadSession } from "@/lib/data";
import { loadLive } from "@/lib/live-server";
import Game from "@/app/components/game";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const session = await loadSession(id);
  return { title: session?.settings.title ?? "Dreh am Rad" };
}

export default async function PlayPage({ params }: Props) {
  await requireAdminPage();
  const { id } = await params;
  const session = await loadSession(id);
  if (!session) notFound();
  return <Game key={session.id} session={session} initial={await loadLive(session.id)} />;
}
