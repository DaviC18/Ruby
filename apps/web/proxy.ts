import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import { PATH_HEADER } from "@/lib/path-header";

// Optimistic gate: no session cookie -> login, keeping the way back in ?next=.
// Whether the session is still valid is checked by the API, through
// requireCurrentTenant() in the painel and in each Server Function.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const path = `${pathname}${search}`;

  if (!getSessionCookie(request)) {
    const login = new URL("/entrar", request.url);
    login.searchParams.set("next", path);
    return NextResponse.redirect(login);
  }

  // Always overwritten here, so a client cannot choose it.
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, path);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  // Everything except the public pages (/, /entrar, /cadastro), Next's own
  // assets and files with an extension (icons, images).
  matcher: ["/((?!_next/|entrar|cadastro|.*\\..*).+)"],
};
