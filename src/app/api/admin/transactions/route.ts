import { NextRequest } from "next/server";
import { pool } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    await requireRole(req, "admin");
    const { rows } = await pool.query(
      `SELECT t.*, p.original_amount, p.discount_percent, p.final_amount, p.currency, p.created_at AS purchase_at
       FROM transactions t JOIN purchases p ON p.id=t.purchase_id
       ORDER BY t.created_at DESC LIMIT 500`
    );
    return { transactions: rows };
  });
}
