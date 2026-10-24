/**
 * Proxy (Next.js 16 Middleware) — optimistic auth redirect only.
 *
 * Checks for the session cookie presence as a fast gate.
 * Full signature verification happens inside the route/server component.
 * Per docs: Proxy is NOT the full auth solution — it is an optimistic check.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PROTECTED = ["/client-area", "/checkout", "/cart"];
const COOKIE_NAME = "eh_session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED.some(
    (path) => pathname === path || pathname.startsWith(path + "/")
  );

  if (isProtected) {
    const hasSession = request.cookies.has(COOKIE_NAME);
    if (!hasSession) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname + request.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/client-area/:path*", "/checkout/:path*", "/cart/:path*"],
};
