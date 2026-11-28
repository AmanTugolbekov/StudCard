import { NextRequest } from "next/server";
import { pool } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/api";
import { decryptString } from "@/lib/crypto";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    await requireRole(req, "admin");
    const { rows } = await pool.query(
      `SELECT s.user_id, s.first_name_encrypted, s.last_name_encrypted, s.faculty_encrypted, s.course, s.verification_status, s.verified_at,
              u.email_encrypted, u.phone_encrypted, u.status, u.created_at, un.name AS university
       FROM students s
       JOIN users u ON u.id=s.user_id
       LEFT JOIN universities un ON un.id=s.university_id
       ORDER BY s.created_at DESC
       LIMIT 500`
    );
    const students = (rows as Record<string, unknown>[]).map((r) => ({
      userId: r.user_id,
      firstName: r.first_name_encrypted ? decryptString(r.first_name_encrypted as string) : null,
      lastName: r.last_name_encrypted ? decryptString(r.last_name_encrypted as string) : null,
      faculty: r.faculty_encrypted ? decryptString(r.faculty_encrypted as string) : null,
      course: r.course,
      verificationStatus: r.verification_status,
      verifiedAt: r.verified_at,
      email: r.email_encrypted ? decryptString(r.email_encrypted as string) : null,
      phone: r.phone_encrypted ? decryptString(r.phone_encrypted as string) : null,
      status: r.status,
      createdAt: r.created_at,
      university: r.university,
    }));
    return { students };
  });
}
