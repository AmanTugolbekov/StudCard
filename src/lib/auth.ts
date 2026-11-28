import type { NextRequest } from "next/server";
import { createHmac, randomBytes } from "node:crypto";
import { pool } from "./db";
import { sessionSecret } from "./crypto";

export type Role = "student" | "partner" | "admin";

export type AuthUser = {
  id: string;
  role: Role;
  email: string | null;
  phone: string | null;
  status: string;
};

export type Session = {
  id: string;
  userId: string;
  role: Role;
  csrfToken: string;
  expiresAt: Date;
};

const SESSION_COOKIE = "sc_session";
const CSRF_COOKIE = "sc_csrf";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14;

function hashToken(token: string): string {
  return createHmac("sha256", sessionSecret()).update(token).digest("hex");
}

export function sessionCookieName(): string { return SESSION_COOKIE; }
export function csrfCookieName(): string { return CSRF_COOKIE; }

export async function createSession(userId: string, role: Role): Promise<{ token: string; csrfToken: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const csrfToken = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await pool.query(
    `INSERT INTO sessions (user_id, role, session_token_hash, csrf_token, expires_at)
     VALUES ($1,$2,$3,$4,$5)`,
    [userId, role, hashToken(token), csrfToken, expiresAt]
  );
  return { token, csrfToken, expiresAt };
}

export async function destroySession(token: string): Promise<void> {
  await pool.query(`UPDATE sessions SET revoked_at = now() WHERE session_token_hash = $1 AND revoked_at IS NULL`, [hashToken(token)]);
}

export async function getSession(req: NextRequest): Promise<Session | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const { rows } = await pool.query(
    `SELECT id, user_id, role, csrf_token, expires_at
     FROM sessions
     WHERE session_token_hash = $1 AND revoked_at IS NULL AND expires_at > now()
     LIMIT 1`,
    [hashToken(token)]
  );
  if (!rows[0]) return null;
  const r = rows[0] as { id: string; user_id: string; role: Role; csrf_token: string; expires_at: Date };
  return { id: r.id, userId: r.user_id, role: r.role, csrfToken: r.csrf_token, expiresAt: r.expires_at };
}

export async function requireUser(req: NextRequest): Promise<AuthUser> {
  const session = await getSession(req);
  if (!session) throw new HttpError(401, "UNAUTHENTICATED", "Нужно войти");
  const { rows } = await pool.query(
    `SELECT id, role, email_encrypted, phone_encrypted, status FROM users WHERE id = $1 AND status NOT IN ('blocked','deleted') LIMIT 1`,
    [session.userId]
  );
  if (!rows[0]) throw new HttpError(401, "UNAUTHENTICATED", "Пользователь не найден");
  const u = rows[0] as { id: string; role: Role; email_encrypted: string | null; phone_encrypted: string | null; status: string };
  // We return contact fields as null; routes that need contact decrypt explicitly. Keep no plaintext here.
  return { id: u.id, role: u.role, email: null, phone: null, status: u.status };
}

export async function requireRole(req: NextRequest, role: Role | Role[]): Promise<AuthUser> {
  const user = await requireUser(req);
  const roles = Array.isArray(role) ? role : [role];
  if (!roles.includes(user.role)) throw new HttpError(403, "FORBIDDEN", "Недостаточно прав");
  return user;
}

export async function requireCsrf(req: NextRequest, session: Session): Promise<void> {
  const method = req.method.toUpperCase();
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return;
  const header = req.headers.get("x-csrf-token") ?? req.headers.get("x-xsrf-token");
  if (!header || header !== session.csrfToken) throw new HttpError(403, "CSRF", "Неверный CSRF-токен");
}

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "";
}
