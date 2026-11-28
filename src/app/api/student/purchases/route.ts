import { NextRequest } from "next/server";
import { pool } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    const user = await requireRole(req, "student");
    const { rows } = await pool.query(
      `SELECT p.id, p.partner_id, p.original_amount, p.discount_percent, p.discount_amount, p.final_amount, p.currency, p.created_at, pr.company_name
       FROM purchases p
       JOIN partners pr ON pr.id=p.partner_id
       WHERE p.student_id=$1
       ORDER BY p.created_at DESC
       LIMIT 200`,
      [user.id]
    );
    return { purchases: rows };
  });
}
