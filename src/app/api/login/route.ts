import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, safeEqual, tokenFor } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const attempt = String(form.get("passcode") ?? "");
  const passcode = process.env.APP_PASSCODE;
  const base = new URL(req.url);

  if (!passcode) {
    return NextResponse.redirect(new URL("/login?error=notset", base), 303);
  }
  if (!safeEqual(await tokenFor(attempt), await tokenFor(passcode))) {
    // Small delay to slow down guessing.
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.redirect(new URL("/login?error=wrong", base), 303);
  }

  const res = NextResponse.redirect(new URL("/", base), 303);
  res.cookies.set(AUTH_COOKIE, await tokenFor(passcode), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // stay signed in for 30 days
  });
  return res;
}
