export type GoogleProfile = {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  givenName: string | null;
  familyName: string | null;
  picture: string | null;
};

export const GOOGLE_STATE_COOKIE = "sc_google_state";
export const GOOGLE_NONCE_COOKIE = "sc_google_nonce";
export const GOOGLE_INTENT_COOKIE = "sc_google_intent";
export const GOOGLE_NEXT_COOKIE = "sc_google_next";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

export function appBase(requestUrl: string): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return new URL(requestUrl).origin;
}

export function googleRedirectUri(requestUrl: string): string {
  const configured = process.env.GOOGLE_REDIRECT_URI?.trim();
  if (configured) return configured;
  return `${appBase(requestUrl)}/api/auth/google/callback`;
}

export function googleAuthUrl(params: {
  requestUrl: string;
  clientId: string;
  state: string;
  nonce: string;
  redirectUri: string;
}): string {
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", params.state);
  url.searchParams.set("nonce", params.nonce);
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export function safeNext(next: string | null, fallback: string): string {
  if (!next) return fallback;
  if (next.startsWith("/") && !next.startsWith("//")) return next;
  return fallback;
}

export async function exchangeGoogleCode(params: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<{ idToken: string; accessToken: string }> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: params.code,
    redirect_uri: params.redirectUri,
    client_id: params.clientId,
    client_secret: params.clientSecret,
  });

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });

  const json = await res.json().catch(() => null) as { id_token?: string; access_token?: string; error?: string } | null;
  if (!res.ok || !json?.id_token || !json?.access_token) {
    throw new Error(`google_token_exchange_failed:${json?.error ?? res.status}`);
  }
  return { idToken: json.id_token, accessToken: json.access_token };
}

export function idTokenNonceMatches(idToken: string, expectedNonce: string | null): boolean {
  if (!expectedNonce) return true;
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString("utf8")) as { nonce?: string };
    return payload.nonce === expectedNonce;
  } catch {
    return false;
  }
}

export async function fetchGoogleProfile(accessToken: string): Promise<GoogleProfile> {
  const res = await fetch(GOOGLE_USERINFO_URL, {
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const json = await res.json().catch(() => null) as Record<string, unknown> | null;
  if (!res.ok || !json) throw new Error(`google_userinfo_failed:${res.status}`);

  const email = typeof json.email === "string" ? json.email.trim().toLowerCase() : "";
  const sub = typeof json.sub === "string" ? json.sub : "";
  if (!sub || !email) throw new Error("google_profile_missing_sub_or_email");

  return {
    sub,
    email,
    emailVerified: json.email_verified === true || json.email_verified === "true",
    name: typeof json.name === "string" ? json.name : null,
    givenName: typeof json.given_name === "string" ? json.given_name : null,
    familyName: typeof json.family_name === "string" ? json.family_name : null,
    picture: typeof json.picture === "string" ? json.picture : null,
  };
}
