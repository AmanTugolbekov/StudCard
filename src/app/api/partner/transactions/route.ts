import { NextRequest } from "next/server";
import { pool } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    const user = await requireRole(req, "partner");
    const { rows: p } = await pool.query(`SELECT id FROM partners WHERE user_id=$1`, [user.id]);
    const partnerId = p[0]?.id as string | undefined;
    if (!partnerId) return { transactions: [] };
    const url = new URL(req.url);
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 500);
    const { rows } = await pool.query(
      `SELECT t.*, p.original_amount, p.discount_percent, p.discount_amount, p.final_amount, p.currency, p.created_at AS purchase_at
       FROM transactions t
       JOIN purchases p ON p.id=t.purchase_id
       WHERE t.partner_id=$1
       ORDER BY t.created_at DESC
       LIMIT $2`,
      [partnerId, limit]
    );
    return { transactions: rows };
  });
}
