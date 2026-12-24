"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_COOKIE, AUTH_MAX_AGE_S, checkPassword, createAuthToken } from "@/lib/auth-token";

export async function loginAction(
  _prev: { error?: string },
  formData: FormData
): Promise<{ error?: string }> {
  if (!process.env.ADMIN_PASSWORD || !process.env.AUTH_SECRET) {
    return { error: "ADMIN_PASSWORD und AUTH_SECRET sind nicht gesetzt." };
  }
  const password = String(formData.get("password") ?? "");
  if (!(await checkPassword(password))) {
    return { error: "Falsches Passwort." };
  }
  (await cookies()).set(AUTH_COOKIE, await createAuthToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: AUTH_MAX_AGE_S,
  });
  const next = String(formData.get("next") ?? "");
  // Only same-site paths, never "//host".
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logoutAction() {
  (await cookies()).delete(AUTH_COOKIE);
  redirect("/login");
}
