// Signed admin cookie, verifiable in proxy.ts and on the server.
// Token format: "<expiry ms>.<base64url HMAC-SHA256 of expiry>".

export const AUTH_COOKIE = "wheel_admin";
export const AUTH_MAX_AGE_S = 60 * 60 * 24 * 30; // 30 days

const encoder = new TextEncoder();

function getSecret(): string | null {
  return process.env.AUTH_SECRET || null;
}

function toBase64Url(bytes: ArrayBuffer): string {
  let binary = "";
  for (const b of new Uint8Array(bytes)) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return toBase64Url(await crypto.subtle.sign("HMAC", key, encoder.encode(data)));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createAuthToken(): Promise<string> {
  const secret = getSecret();
  if (!secret) throw new Error("AUTH_SECRET is not set");
  const expiry = String(Date.now() + AUTH_MAX_AGE_S * 1000);
  return `${expiry}.${await hmac(secret, expiry)}`;
}

export async function verifyAuthToken(token: string | undefined): Promise<boolean> {
  const secret = getSecret();
  if (!secret || !token) return false;
  const [expiry, signature] = token.split(".");
  if (!expiry || !signature || !/^\d+$/.test(expiry)) return false;
  if (Number(expiry) < Date.now()) return false;
  return timingSafeEqual(signature, await hmac(secret, expiry));
}

/** Compares a login attempt with ADMIN_PASSWORD without leaking its length. */
export async function checkPassword(attempt: string): Promise<boolean> {
  const password = process.env.ADMIN_PASSWORD;
  const secret = getSecret();
  if (!password || !secret) return false;
  const [a, b] = await Promise.all([hmac(secret, attempt), hmac(secret, password)]);
  return timingSafeEqual(a, b);
}
