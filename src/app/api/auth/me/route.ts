import { NextRequest } from "next/server";
import { getSession, requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { handle } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    const session = await getSession(req);
    if (!session) return { authenticated: false };
    const user = await requireUser(req);
    let student = null;
    let partner = null;
    if (user.role === "student") {
      const { rows } = await pool.query(`SELECT verification_status FROM students WHERE user_id=$1`, [user.id]);
      student = rows[0] ?? null;
    }
    if (user.role === "partner") {
      const { rows } = await pool.query(`SELECT verification_status, active FROM partners WHERE user_id=$1`, [user.id]);
      partner = rows[0] ?? null;
    }
    return { authenticated: true, user, sessionCsrfToken: session.csrfToken, student, partner };
  });
}
