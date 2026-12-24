import { NextResponse, type NextRequest } from "next/server";
import { isUuid } from "@/lib/data";
import { guessCommandSchema } from "@/lib/live";
import { guessAsGuest, loadPublicLook } from "@/lib/live-server";

type Context = { params: Promise<{ id: string }> };

// For guests who scanned the QR code, so without a login (see proxy.ts). They
// can look around and guess, nothing else. Never hand out the name, address or
// coordinates of the place.

const NOT_FOUND = () => NextResponse.json({ error: "Unknown session" }, { status: 404 });

export async function GET(_request: NextRequest, { params }: Context) {
  const { id } = await params;
  if (!isUuid(id)) return NOT_FOUND();
  return NextResponse.json(await loadPublicLook(id), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest, { params }: Context) {
  const { id } = await params;
  if (!isUuid(id)) return NOT_FOUND();
  const guess = guessCommandSchema.safeParse(await request.json().catch(() => null));
  if (!guess.success) return NextResponse.json({ error: "Unknown command" }, { status: 400 });
  switch (await guessAsGuest(id, guess.data)) {
    case "ok":
      return NextResponse.json({});
    case "closed":
      return NextResponse.json({ error: "Zu spät, diese Runde ist vorbei." }, { status: 409 });
    case "notPlaying":
      return NextResponse.json(
        { error: "Bei diesem Geschenk tippst du nicht mit." },
        { status: 409 }
      );
  }
}
