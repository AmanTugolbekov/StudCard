import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { hashLookup, verifyPassword } from "@/lib/crypto";
import { createSession, sessionCookieName, csrfCookieName, HttpError, clientIp } from "@/lib/auth";
import { handle } from "@/lib/api";
import { audit } from "@/lib/audit";

const schema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(200),
});

export async function POST(req: NextRequest) {
  return handle(req, async () => {
    const body = schema.parse(await req.json());
    const email = body.email.trim().toLowerCase();
    const { rows } = await pool.query(
      `SELECT id, role, status, password_hash FROM users WHERE email_hash=$1 AND deleted_at IS NULL LIMIT 1`,
      [hashLookup(email)]
    );
    const user = rows[0] as { id: string; role: string; status: string; password_hash: string } | undefined;
    if (!user || !(await verifyPassword(body.password, user.password_hash))) {
      throw new HttpError(401, "INVALID_CREDENTIALS", "Неверный email или пароль");
    }
    if (user.status === "blocked" || user.status === "deleted") throw new HttpError(403, "BLOCKED", "Аккаунт заблокирован");

    const session = await createSession(user.id, user.role as "student" | "partner" | "admin");
    const secure = process.env.NODE_ENV === "production";
    const res = NextResponse.json({ ok: true, data: { userId: user.id, role: user.role, csrfToken: session.csrfToken } });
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
    await audit({ actorUserId: user.id, actorRole: user.role, action: "login", entityType: "user", entityId: user.id, ip: clientIp(req) });
    return res;
  });
}
