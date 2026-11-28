import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/api";

function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  if (s.includes(",") || s.includes("\n") || s.includes('"')) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    const user = await requireRole(req, "partner");
    const { rows: p } = await pool.query(`SELECT id FROM partners WHERE user_id=$1`, [user.id]);
    const partnerId = p[0]?.id as string | undefined;
    if (!partnerId) return { rows: [] };

    const url = new URL(req.url);
    const period = url.searchParams.get("period") === "month" ? "month" : "day";
    const format = url.searchParams.get("format") === "csv" ? "csv" : "json";
    const from = url.searchParams.get("from") ?? new Date(Date.now() - 30 * 86400000).toISOString();
    const to = url.searchParams.get("to") ?? new Date().toISOString();

    const { rows } = await pool.query(
      `SELECT
         date_trunc($3, t.created_at) AS period,
         count(*)::int AS purchases,
         sum(p.original_amount)::numeric AS original_amount,
         sum(p.discount_amount)::numeric AS discount_amount,
         sum(p.final_amount)::numeric AS final_amount,
         sum(t.commission_amount)::numeric AS commission_amount,
         sum(t.net_amount)::numeric AS net_amount,
         p.currency
       FROM transactions t
       JOIN purchases p ON p.id=t.purchase_id
       WHERE t.partner_id=$1 AND t.created_at >= $2::timestamptz AND t.created_at < $4::timestamptz
       GROUP BY period, p.currency
       ORDER BY period ASC, p.currency ASC`,
      [partnerId, from, period, to]
    );

    if (format === "csv") {
      const header = ["period", "purchases", "original_amount", "discount_amount", "final_amount", "commission_amount", "net_amount", "currency"];
      const lines = [header.join(",")];
      for (const r of rows as Record<string, unknown>[]) {
        lines.push(header.map((h) => csvEscape(r[h])).join(","));
      }
      return new NextResponse(lines.join("\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="report-${period}.csv"` } });
    }

    return { period, from, to, rows };
  });
}
