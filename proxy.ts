import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, verifyAuthToken } from "@/lib/auth-token";

// Everything except the login page, the page behind the QR code of a "geo"
// round (/look) and static assets needs the admin cookie,
// including the Google-backed API routes, which cost money per call.
// Pages and actions check again on the server (lib/auth.ts).
export async function proxy(request: NextRequest) {
  const ok = await verifyAuthToken(request.cookies.get(AUTH_COOKIE)?.value);
  if (ok) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }

  const login = new URL("/login", request.url);
  if (request.nextUrl.pathname !== "/") {
    login.searchParams.set("next", request.nextUrl.pathname);
  }
  return NextResponse.redirect(login);
}

// The phone fetches the manifest without cookies, so it must stay public.
export const config = {
  matcher: [
    "/((?!login|look/|api/look/|_next/static|_next/image|favicon.ico|manifest.webmanifest|img/|lottie/|pokerchip.svg).*)",
  ],
};
