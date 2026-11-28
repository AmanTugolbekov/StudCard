import { NextRequest, NextResponse } from "next/server";
import { encryptString, hashLookup, hashPassword, randomToken, safeEqual } from "@/lib/crypto";
import { createSession, sessionCookieName, csrfCookieName, clientIp } from "@/lib/auth";
import { appBase, exchangeGoogleCode, fetchGoogleProfile, googleRedirectUri, idTokenNonceMatches, safeNext, GOOGLE_STATE_COOKIE, GOOGLE_NONCE_COOKIE, GOOGLE_INTENT_COOKIE, GOOGLE_NEXT_COOKIE } from "@/lib/google";
import { withTransaction } from "@/lib/db";
import { audit } from "@/lib/audit";

function clearGoogleCookies(res: NextResponse, secure: boolean): void {
  for (const name of [GOOGLE_STATE_COOKIE, GOOGLE_NONCE_COOKIE, GOOGLE_INTENT_COOKIE, GOOGLE_NEXT_COOKIE]) {
    res.cookies.set(name, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
  }
}

export async function GET(req: NextRequest) {
  const base = appBase(req.url);
  const secure = process.env.NODE_ENV === "production";

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) throw new Error("google_oauth_not_configured");

    const code = req.nextUrl.searchParams.get("code");
    const state = req.nextUrl.searchParams.get("state");
    const stateCookie = req.cookies.get(GOOGLE_STATE_COOKIE)?.value;
    const nonceCookie = req.cookies.get(GOOGLE_NONCE_COOKIE)?.value ?? null;
    const intentCookie = req.cookies.get(GOOGLE_INTENT_COOKIE)?.value ?? "login";
    const nextCookie = req.cookies.get(GOOGLE_NEXT_COOKIE)?.value ?? null;

    if (!code || !state || !stateCookie || !safeEqual(state, stateCookie)) throw new Error("invalid_google_state");

    const intent = intentCookie === "student" || intentCookie === "partner" ? intentCookie : "login";
    const fallbackNext = intent === "partner" ? "/partner" : "/dashboard";
    const next = safeNext(nextCookie, fallbackNext);

    const { idToken, accessToken } = await exchangeGoogleCode({
      code,
      clientId,
      clientSecret,
      redirectUri: googleRedirectUri(req.url),
    });

    if (!idTokenNonceMatches(idToken, nonceCookie)) throw new Error("invalid_google_nonce");

    const profile = await fetchGoogleProfile(accessToken);
    if (!profile.emailVerified) throw new Error("google_email_not_verified");

    const email = profile.email.trim().toLowerCase();
    const emailHash = hashLookup(email);
    const firstName = profile.givenName?.trim() || profile.name?.split(" ")[0]?.trim() || "Google";
    const lastName = profile.familyName?.trim() || profile.name?.split(" ").slice(1).join(" ").trim() || "User";

    const user = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT id, role, status FROM users WHERE google_sub=$1 OR email_hash=$2 ORDER BY google_sub=$1 DESC LIMIT 1`,
        [profile.sub, emailHash]
      );
      const existing = rows[0] as { id: string; role: "student" | "partner" | "admin"; status: string } | undefined;

      if (existing) {
        await client.query(
          `UPDATE users
           SET google_sub=$2,
               email_hash=$3,
               email_encrypted=$4,
               avatar_url=$5,
               updated_at=now()
           WHERE id=$1`,
          [existing.id, profile.sub, emailHash, encryptString(email), profile.picture ?? null]
        );
        return existing;
      }

      if (intent === "login") throw new Error("google_account_not_found");

      const role = intent === "partner" ? "partner" : "student";
      const randomPasswordHash = await hashPassword(randomToken(32));
      const { rows: inserted } = await client.query(
        `INSERT INTO users (role, status, language, email_hash, email_encrypted, password_hash, google_sub, avatar_url)
         VALUES ($1,'pending','ru',$2,$3,$4,$5,$6)
         RETURNING id, role, status`,
        [role, emailHash, encryptString(email), randomPasswordHash, profile.sub, profile.picture ?? null]
      );
      const created = inserted[0] as { id: string; role: "student" | "partner"; status: string };

      if (role === "student") {
        await client.query(
          `INSERT INTO students (user_id, first_name_encrypted, last_name_encrypted, verification_status)
           VALUES ($1,$2,$3,'pending')`,
          [created.id, encryptString(firstName), encryptString(lastName)]
        );
      } else {
        await client.query(
          `INSERT INTO partners (user_id, company_name, contact_name_encrypted, contact_email_encrypted, verification_status, active)
           VALUES ($1,$2,$3,$4,'pending',false)`,
          [created.id, profile.name ?? email, encryptString(firstName + (lastName ? ` ${lastName}` : "")), encryptString(email)]
        );
      }

      await client.query(
        `INSERT INTO consents (user_id, document_type, version, accepted_at, ip)
         VALUES ($1,'privacy_policy','mvp-0.1',now(),$2)`,
        [created.id, clientIp(req)]
      );

      return created;
    });

    if (user.status === "blocked" || user.status === "deleted") throw new Error("account_blocked");

    const session = await createSession(user.id, user.role);
    const res = NextResponse.redirect(new URL(next, base));

    res.cookies.set(sessionCookieName(), session.token, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      expires: session.expiresAt,
    });
    res.cookies.set(csrfCookieName(), session.csrfToken, {
      httpOnly: false,
      secure,
      sameSite: "lax",
      path: "/",
      expires: session.expiresAt,
    });

    clearGoogleCookies(res, secure);
    await audit({ actorUserId: user.id, actorRole: user.role, action: "google_login", entityType: "user", entityId: user.id, ip: clientIp(req), metadata: { intent } });
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "google_oauth_failed";
    const res = NextResponse.redirect(new URL(`/login?google_error=${encodeURIComponent(message)}`, base));
    clearGoogleCookies(res, secure);
    return res;
  }
}
