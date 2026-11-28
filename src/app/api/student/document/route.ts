import { NextRequest } from "next/server";
import { pool } from "@/lib/db";
import { encryptBuffer } from "@/lib/crypto";
import { getSession, requireRole, requireCsrf, HttpError, clientIp } from "@/lib/auth";
import { handle } from "@/lib/api";
import { audit } from "@/lib/audit";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "application/pdf"]);

export async function POST(req: NextRequest) {
  return handle(req, async () => {
    const session = await getSession(req);
    if (!session) throw new HttpError(401, "UNAUTHENTICATED", "Нужно войти");
    await requireCsrf(req, session);
    const user = await requireRole(req, "student");

    const form = await req.formData();
    const file = form.get("document");
    if (!(file instanceof File)) throw new HttpError(400, "NO_FILE", "Файл не найден");
    if (file.size > MAX_BYTES) throw new HttpError(413, "TOO_LARGE", "Файл слишком большой");
    if (!ALLOWED.has(file.type)) throw new HttpError(400, "BAD_TYPE", "Разрешены JPEG, PNG, PDF");

    const buf = Buffer.from(await file.arrayBuffer());
    const encrypted = encryptBuffer(buf);
    const { rows } = await pool.query(
      `INSERT INTO student_documents (student_id, type, mime_type, data_encrypted, review_status)
       VALUES ($1,'student_card',$2,$3,'pending')
       RETURNING id`,
      [user.id, file.type, encrypted]
    );
    await audit({ actorUserId: user.id, actorRole: "student", action: "upload_student_document", entityType: "student_document", entityId: rows[0].id as string, ip: clientIp(req) });
    return { documentId: rows[0].id, reviewStatus: "pending" };
  });
}
