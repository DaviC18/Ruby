import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import { PATH_HEADER } from "@/lib/path-header";

// Optimistic gate: no session cookie -> login, keeping the way back in ?next=.
// Whether the session is still valid is checked by the API, through
// requireCurrentTenant() in the painel and in each Server Function.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = Boolean(getSessionCookie(request));

  // "/" is the public landing page; an owner with a session goes straight to
  // the painel. A stale cookie lands on /inicio, which sends it to /entrar.
  if (pathname === "/") {
    return hasSession
      ? NextResponse.redirect(new URL("/inicio", request.url))
      : NextResponse.next();
  }

  const path = `${pathname}${search}`;
  if (!hasSession) {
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
  // "/" plus everything except the public pages (/entrar, /cadastro), the
  // share image, Next's own assets and files with an extension (icons,
  // images, robots.txt, sitemap.xml).
  matcher: ["/", "/((?!_next/|entrar|cadastro|opengraph-image|.*\\..*).+)"],
};
