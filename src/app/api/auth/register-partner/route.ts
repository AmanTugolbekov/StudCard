import { NextRequest } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { encryptString, hashLookup, hashPassword } from "@/lib/crypto";
import { handle } from "@/lib/api";
import { audit } from "@/lib/audit";
import { clientIp } from "@/lib/auth";

const schema = z.object({
  companyName: z.string().trim().min(1).max(200),
  taxId: z.string().trim().max(50).optional().or(z.literal("")),
  contactName: z.string().trim().max(100).optional().or(z.literal("")),
  contactPhone: z.string().trim().max(30).optional().or(z.literal("")),
  contactEmail: z.string().trim().email().optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  category: z.string().trim().max(100).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().min(5).max(30).optional().or(z.literal("")),
  password: z.string().min(8).max(200),
  language: z.enum(["ru", "ky", "en"]).default("ru"),
  consent: z.boolean().refine((v) => v === true, { message: "consent required" }),
}).refine((v) => !!v.email || !!v.phone, { message: "email or phone required" });

export async function POST(req: NextRequest) {
  return handle(req, async () => {
    const body = schema.parse(await req.json());
    const email = body.email?.trim().toLowerCase() || null;
    const phone = body.phone?.trim() || null;
    const passwordHash = await hashPassword(body.password);

    const partnerId = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO users (role, status, language, email_hash, email_encrypted, phone_hash, phone_encrypted, password_hash)
         VALUES ('partner','pending',$1,$2,$3,$4,$5,$6)
         RETURNING id`,
        [
          body.language,
          email ? hashLookup(email) : null,
          email ? encryptString(email) : null,
          phone ? hashLookup(phone) : null,
          phone ? encryptString(phone) : null,
          passwordHash,
        ]
      );
      const userId = rows[0].id as string;
      const { rows: pRows } = await client.query(
        `INSERT INTO partners (user_id, company_name, tax_id_hash, tax_id_encrypted, contact_name_encrypted, contact_phone_encrypted, contact_email_encrypted, address_encrypted, city, category, verification_status, active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending',false)
         RETURNING id`,
        [
          userId,
          body.companyName,
          body.taxId ? hashLookup(body.taxId) : null,
          body.taxId ? encryptString(body.taxId) : null,
          body.contactName ? encryptString(body.contactName) : null,
          body.contactPhone ? encryptString(body.contactPhone) : null,
          body.contactEmail ? encryptString(body.contactEmail) : null,
          body.address ? encryptString(body.address) : null,
          body.city || null,
          body.category || null,
        ]
      );
      await client.query(
        `INSERT INTO consents (user_id, document_type, version, accepted_at, ip)
         VALUES ($1,'privacy_policy','mvp-0.1',now(),$2)`,
        [userId, clientIp(req)]
      );
      return pRows[0].id as string;
    });

    await audit({ actorRole: "partner", action: "register_partner", entityType: "partner", entityId: partnerId, ip: clientIp(req) });
    return { partnerId, status: "pending", message: "Партнёр создан. Дождитесь подтверждения администратора." };
  });
}
