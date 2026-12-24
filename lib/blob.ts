// Vercel Blob stores are private by default now; set BLOB_ACCESS=public for a
// public store. Private images are served through /api/blob/<pathname>.
export type BlobAccess = "public" | "private";

export function blobAccess(): BlobAccess {
  return process.env.BLOB_ACCESS === "public" ? "public" : "private";
}

export function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

/** Only our own upload folder, no path tricks. */
export const UPLOAD_PATH_PATTERN = /^wheel\/[A-Za-z0-9._-]{1,200}$/;
