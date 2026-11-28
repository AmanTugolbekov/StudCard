import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { encryptString, hashLookup, hashPassword } from "@/lib/crypto";
import { HttpError } from "@/lib/auth";
import { handle } from "@/lib/api";
import { audit } from "@/lib/audit";
import { clientIp } from "@/lib/auth";

const schema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().min(5).max(30).optional().or(z.literal("")),
  password: z.string().min(8).max(200),
  universityId: z.string().uuid().optional().or(z.literal("")),
  faculty: z.string().trim().max(200).optional().or(z.literal("")),
  course: z.string().trim().max(50).optional().or(z.literal("")),
  language: z.enum(["ru", "ky", "en"]).default("ru"),
  consent: z.boolean().refine((v) => v === true, { message: "consent required" }),
}).refine((v) => !!v.email || !!v.phone, { message: "email or phone required" });

export async function POST(req: NextRequest) {
  return handle(req, async () => {
    const body = schema.parse(await req.json());
    const email = body.email?.trim().toLowerCase() || null;
    const phone = body.phone?.trim() || null;
    const passwordHash = await hashPassword(body.password);

    const userId = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO users (role, status, language, email_hash, email_encrypted, phone_hash, phone_encrypted, password_hash)
         VALUES ('student','pending',$1,$2,$3,$4,$5,$6)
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
      const id = rows[0].id as string;
      await client.query(
        `INSERT INTO students (user_id, first_name_encrypted, last_name_encrypted, university_id, faculty_encrypted, course, verification_status)
         VALUES ($1,$2,$3,$4,$5,$6,'pending')`,
        [
          id,
          encryptString(body.firstName),
          encryptString(body.lastName),
          body.universityId || null,
          body.faculty ? encryptString(body.faculty) : null,
          body.course || null,
        ]
      );
      await client.query(
        `INSERT INTO consents (user_id, document_type, version, accepted_at, ip)
         VALUES ($1,'privacy_policy','mvp-0.1',now(),$2)`,
        [id, clientIp(req)]
      );
      return id;
    });

    await audit({ actorUserId: userId, actorRole: "student", action: "register_student", entityType: "user", entityId: userId, ip: clientIp(req) });
    return { userId, status: "pending", message: "Аккаунт создан. Загрузите документ и дождитесь подтверждения." };
  });
}
