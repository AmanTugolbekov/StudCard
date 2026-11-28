import { NextRequest, NextResponse } from "next/server";
import { randomToken } from "@/lib/crypto";
import { appBase, googleAuthUrl, googleRedirectUri, safeNext, GOOGLE_STATE_COOKIE, GOOGLE_NONCE_COOKIE, GOOGLE_INTENT_COOKIE, GOOGLE_NEXT_COOKIE } from "@/lib/google";

export async function GET(req: NextRequest) {
  const base = appBase(req.url);
  const intent = req.nextUrl.searchParams.get("intent") ?? "login";
  const normalizedIntent = intent === "student" || intent === "partner" ? intent : "login";
  const fallbackNext = normalizedIntent === "partner" ? "/partner" : "/dashboard";
  const next = safeNext(req.nextUrl.searchParams.get("next"), fallbackNext);

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    return NextResponse.redirect(new URL(`/login?google_error=not_configured`, base));
  }

  const state = randomToken(32);
  const nonce = randomToken(32);
  const redirectUri = googleRedirectUri(req.url);
  const secure = process.env.NODE_ENV === "production";

  const authUrl = googleAuthUrl({ requestUrl: req.url, clientId, state, nonce, redirectUri });
  const res = NextResponse.redirect(authUrl);

  res.cookies.set(GOOGLE_STATE_COOKIE, state, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 600 });
  res.cookies.set(GOOGLE_NONCE_COOKIE, nonce, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 600 });
  res.cookies.set(GOOGLE_INTENT_COOKIE, normalizedIntent, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 600 });
  res.cookies.set(GOOGLE_NEXT_COOKIE, next, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 600 });

  return res;
}
