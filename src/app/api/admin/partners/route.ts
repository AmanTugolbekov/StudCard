import { NextRequest } from "next/server";
import { pool } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/api";
import { decryptString } from "@/lib/crypto";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    await requireRole(req, "admin");
    const { rows } = await pool.query(
      `SELECT p.id, p.user_id, p.company_name, p.city, p.category, p.verification_status, p.active, p.created_at,
              p.contact_name_encrypted, p.contact_phone_encrypted, p.contact_email_encrypted, p.tax_id_encrypted
       FROM partners p
       ORDER BY p.created_at DESC
       LIMIT 500`
    );
    const partners = (rows as Record<string, unknown>[]).map((r) => ({
      id: r.id,
      userId: r.user_id,
      companyName: r.company_name,
      city: r.city,
      category: r.category,
      verificationStatus: r.verification_status,
      active: r.active,
      createdAt: r.created_at,
      contactName: r.contact_name_encrypted ? decryptString(r.contact_name_encrypted as string) : null,
      contactPhone: r.contact_phone_encrypted ? decryptString(r.contact_phone_encrypted as string) : null,
      contactEmail: r.contact_email_encrypted ? decryptString(r.contact_email_encrypted as string) : null,
      taxId: r.tax_id_encrypted ? decryptString(r.tax_id_encrypted as string) : null,
    }));
    return { partners };
  });
}
