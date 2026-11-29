import { NextRequest } from "next/server";
import { pool } from "@/lib/db";
import { handle } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    const { rows: partners } = await pool.query(
      `SELECT id, company_name, city, category
       FROM partners
       WHERE verification_status='verified' AND active=true
       ORDER BY company_name ASC`
    );
    const { rows: discounts } = await pool.query(
      `SELECT d.id, d.partner_id, d.product_id, d.title, d.description, d.percent, d.starts_at, d.ends_at, d.terms
       FROM discounts d
       JOIN partners p ON p.id=d.partner_id
       WHERE p.verification_status='verified' AND p.active=true
         AND d.active=true
         AND (d.starts_at IS NULL OR d.starts_at <= now())
         AND (d.ends_at IS NULL OR d.ends_at > now())
       ORDER BY d.partner_id, d.percent DESC`
    );
    const { rows: products } = await pool.query(
      `SELECT pr.id, pr.partner_id, pr.name, pr.description, pr.price, pr.currency, pr.category, pr.image_url
       FROM products pr
       JOIN partners p ON p.id=pr.partner_id
       WHERE p.verification_status='verified' AND p.active=true
         AND pr.active=true
       ORDER BY pr.partner_id, pr.name ASC`
    );
    return { partners, discounts, products };
  });
}
