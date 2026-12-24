import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_COOKIE, verifyAuthToken } from "./auth-token";

export async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(AUTH_COOKIE)?.value;
  return verifyAuthToken(token);
}

/** For pages: sends to the login page when not signed in. */
export async function requireAdminPage(): Promise<void> {
  if (!(await isAdmin())) redirect("/login");
}

/** For server actions and route handlers. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) throw new Error("Nicht angemeldet");
}
