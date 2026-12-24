import { NextResponse, type NextRequest } from "next/server";
import { isUuid } from "@/lib/data";
import { loadPublicSpot } from "@/lib/live-server";

/**
 * For guests who scanned the QR code, so without a login (see proxy.ts). Only
 * hand out what is needed to look around: no name, address or coordinates.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Unknown session" }, { status: 404 });
  return NextResponse.json(
    { spot: await loadPublicSpot(id) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
