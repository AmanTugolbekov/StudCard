import { NextRequest } from "next/server";
import { pool } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    await requireRole(req, "admin");
    const { rows } = await pool.query(
      `SELECT id, student_id, plan, status, price, currency, started_at, expires_at, payment_status, created_at
       FROM subscriptions ORDER BY created_at DESC LIMIT 500`
    );
    return { subscriptions: rows };
  });
}
