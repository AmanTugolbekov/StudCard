import { NextRequest, NextResponse } from "next/server";
import { getSession, destroySession, sessionCookieName, csrfCookieName, requireCsrf } from "@/lib/auth";
import { handle } from "@/lib/api";

export async function POST(req: NextRequest) {
  return handle(req, async () => {
    const session = await getSession(req);
    if (session) {
      await requireCsrf(req, session);
      const token = req.cookies.get(sessionCookieName())?.value;
      if (token) await destroySession(token);
    }
    const res = NextResponse.json({ ok: true, data: null });
    const secure = process.env.NODE_ENV === "production";
    res.cookies.set(sessionCookieName(), "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
    res.cookies.set(csrfCookieName(), "", { httpOnly: false, secure, sameSite: "lax", path: "/", maxAge: 0 });
    return res;
  });
}
