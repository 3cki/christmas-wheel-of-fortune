import { NextResponse, type NextRequest } from "next/server";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { issueSignedToken } from "@vercel/blob";
import { isAdmin } from "@/lib/auth";
import { blobAccess, isBlobConfigured, UPLOAD_PATH_PATTERN } from "@/lib/blob";

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_BYTES = 15 * 1024 * 1024;

// Tells the admin page how uploads are stored.
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  return NextResponse.json({ configured: isBlobConfigured(), access: blobAccess() });
}

// Issues a presigned URL so the admin uploads straight from the browser to
// Vercel Blob (no request size limit on our function). Works with the store's
// OIDC connection (BLOB_STORE_ID) or a BLOB_READ_WRITE_TOKEN.
export async function POST(request: NextRequest) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  if (!isBlobConfigured()) {
    return NextResponse.json(
      { error: "Bild-Upload ist nicht eingerichtet (kein Vercel-Blob-Store verbunden)." },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as HandleUploadPresignedBody;
    const result = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname) => {
        if (!UPLOAD_PATH_PATTERN.test(pathname)) throw new Error("Ungültiger Dateiname");
        const token = await issueSignedToken({
          pathname,
          operations: ["put"],
          allowedContentTypes: ALLOWED_TYPES,
          maximumSizeInBytes: MAX_BYTES,
          validUntil: Date.now() + 10 * 60 * 1000,
        });
        return {
          token,
          urlOptions: { allowedContentTypes: ALLOWED_TYPES, maximumSizeInBytes: MAX_BYTES },
        };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("Upload token error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Upload fehlgeschlagen" },
      { status: 400 }
    );
  }
}
