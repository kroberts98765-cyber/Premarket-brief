import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, isRobotRequest, safeEqual, tokenFor } from "@/lib/auth";

export async function middleware(req: NextRequest) {
  const passcode = process.env.APP_PASSCODE;
  const cookie = req.cookies.get(AUTH_COOKIE)?.value;

  if (passcode && cookie && safeEqual(cookie, await tokenFor(passcode))) {
    return NextResponse.next();
  }

  // The weekday-morning GitHub job (see .github/workflows/morning-load.yml) uses its own secret.
  if (isRobotRequest(req.nextUrl.pathname, req.headers.get("authorization"), process.env.INGEST_SECRET)) {
    return NextResponse.next();
  }

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except the login page, login API, and static files.
  matcher: ["/((?!login|api/login|_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png).*)"],
};
