import { NextRequest } from "next/server";
import { pool } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    await requireRole(req, "admin");
    const stats = await pool.query(
      `SELECT
         (SELECT count(*)::int FROM users WHERE role='student' AND deleted_at IS NULL) AS students,
         (SELECT count(*)::int FROM students WHERE verification_status='verified') AS verified_students,
         (SELECT count(*)::int FROM partners WHERE verification_status='verified' AND active=true) AS active_partners,
         (SELECT count(*)::int FROM subscriptions WHERE status='active' AND (expires_at IS NULL OR expires_at>now())) AS active_subscriptions,
         (SELECT count(*)::int FROM purchases WHERE status='confirmed') AS purchases,
         COALESCE((SELECT sum(final_amount)::numeric FROM purchases WHERE status='confirmed'),0) AS total_final_amount,
         COALESCE((SELECT sum(commission_amount)::numeric FROM transactions),0) AS total_commission`
    );
    return { stats: stats.rows[0] ?? {} };
  });
}
