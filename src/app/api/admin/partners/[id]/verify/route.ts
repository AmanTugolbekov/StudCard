import { NextRequest } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { getSession, requireRole, requireCsrf, clientIp, HttpError } from "@/lib/auth";
import { handle } from "@/lib/api";
import { audit } from "@/lib/audit";

const schema = z.object({ status: z.enum(["verified", "rejected"]), active: z.boolean().optional() });

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(req, async () => {
    const session = await getSession(req);
    if (!session) throw new HttpError(401, "UNAUTHENTICATED", "Нужно войти");
    await requireCsrf(req, session);
    const admin = await requireRole(req, "admin");
    const { id } = await ctx.params;
    const body = schema.parse(await req.json());
    const active = body.active ?? body.status === "verified";

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE partners SET verification_status=$2, active=$3, updated_at=now() WHERE id=$1`,
        [id, body.status, active]
      );
      await client.query(`UPDATE users SET status=$2, updated_at=now() WHERE id=(SELECT user_id FROM partners WHERE id=$1)`, [id, body.status === "verified" ? "verified" : "pending"]);
    });

    await audit({ actorUserId: admin.id, actorRole: "admin", action: `verify_partner_${body.status}`, entityType: "partner", entityId: id, ip: clientIp(req) });
    return { id, status: body.status, active };
  });
}
