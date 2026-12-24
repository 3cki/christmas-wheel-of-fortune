import { NextResponse, type NextRequest } from "next/server";
import { get } from "@vercel/blob";
import { isAdmin } from "@/lib/auth";
import { UPLOAD_PATH_PATTERN } from "@/lib/blob";

// Serves images from a private Blob store to signed-in users. Upload names are
// unique, so the browser may cache them for good.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  const pathname = (await params).path.join("/");
  if (!UPLOAD_PATH_PATTERN.test(pathname)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const result = await get(pathname, { access: "private" }).catch(() => null);
  if (!result || result.statusCode !== 200) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(result.stream, {
    headers: {
      "Content-Type": result.blob.contentType,
      "Content-Length": String(result.blob.size),
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
