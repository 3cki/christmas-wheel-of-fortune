import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/auth";
import { isUuid, sessionExists } from "@/lib/data";
import { liveCommandSchema } from "@/lib/live";
import { loadLive, runCommand } from "@/lib/live-server";

type Context = { params: Promise<{ id: string }> };

const NO_STORE = { headers: { "Cache-Control": "no-store" } };

export async function GET(_request: NextRequest, { params }: Context) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Unknown session" }, { status: 404 });
  return NextResponse.json(await loadLive(id), NO_STORE);
}

/** Runs one command and answers with the resulting snapshot. */
export async function POST(request: NextRequest, { params }: Context) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  const { id } = await params;
  if (!isUuid(id) || !(await sessionExists(id))) {
    return NextResponse.json({ error: "Unknown session" }, { status: 404 });
  }
  const command = liveCommandSchema.safeParse(await request.json().catch(() => null));
  if (!command.success) {
    return NextResponse.json({ error: "Unknown command" }, { status: 400 });
  }
  await runCommand(id, command.data);
  return NextResponse.json(await loadLive(id), NO_STORE);
}
