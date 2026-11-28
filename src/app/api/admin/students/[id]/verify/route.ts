import { NextRequest } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { getSession, requireRole, requireCsrf, clientIp, HttpError } from "@/lib/auth";
import { handle } from "@/lib/api";
import { audit } from "@/lib/audit";

const schema = z.object({ status: z.enum(["verified", "rejected"]) });

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(req, async () => {
    const session = await getSession(req);
    if (!session) throw new HttpError(401, "UNAUTHENTICATED", "Нужно войти");
    await requireCsrf(req, session);
    const admin = await requireRole(req, "admin");
    const { id } = await ctx.params;
    const body = schema.parse(await req.json());

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE students SET verification_status=$2, verified_at=CASE WHEN $2='verified' THEN now() ELSE NULL END, verified_by=$3, updated_at=now() WHERE user_id=$1`,
        [id, body.status, admin.id]
      );
      await client.query(`UPDATE users SET status=$2, updated_at=now() WHERE id=$1`, [id, body.status === "verified" ? "verified" : "pending"]);
      await client.query(
        `UPDATE student_documents SET review_status=$2, reviewed_by=$3, reviewed_at=now() WHERE student_id=$1`,
        [id, body.status === "verified" ? "approved" : "rejected", admin.id]
      );
    });

    await audit({ actorUserId: admin.id, actorRole: "admin", action: `verify_student_${body.status}`, entityType: "student", entityId: id, ip: clientIp(req) });
    return { id, status: body.status };
  });
}
