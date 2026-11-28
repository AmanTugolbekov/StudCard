import { NextRequest } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { getSession, requireRole, requireCsrf, clientIp, HttpError } from "@/lib/auth";
import { handle } from "@/lib/api";
import { audit } from "@/lib/audit";

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  percent: z.number().min(0).max(100).optional(),
  startsAt: z.string().datetime().optional().or(z.literal("")),
  endsAt: z.string().datetime().optional().or(z.literal("")),
  terms: z.string().trim().max(1000).optional().or(z.literal("")),
  active: z.boolean().optional(),
});

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(req, async () => {
    const session = await getSession(req);
    if (!session) throw new HttpError(401, "UNAUTHENTICATED", "Нужно войти");
    await requireCsrf(req, session);
    const user = await requireRole(req, "partner");
    const { id } = await ctx.params;
    const body = patchSchema.parse(await req.json());

    const { rows: owned } = await pool.query(
      `SELECT d.id FROM discounts d JOIN partners p ON p.id=d.partner_id WHERE d.id=$1 AND p.user_id=$2`,
      [id, user.id]
    );
    if (!owned[0]) throw new HttpError(404, "NOT_FOUND", "Скидка не найдена");

    const { rows } = await pool.query(
      `UPDATE discounts SET
         title=COALESCE($2,title),
         description=COALESCE(NULLIF($3,''),description),
         percent=COALESCE($4,percent),
         starts_at=COALESCE(NULLIF($5,''),starts_at),
         ends_at=COALESCE(NULLIF($6,''),ends_at),
         terms=COALESCE(NULLIF($7,''),terms),
         active=COALESCE($8,active),
         updated_at=now()
       WHERE id=$1
       RETURNING *`,
      [id, body.title ?? null, body.description ?? null, body.percent ?? null, body.startsAt ?? null, body.endsAt ?? null, body.terms ?? null, body.active ?? null]
    );
    await audit({ actorUserId: user.id, actorRole: "partner", action: "update_discount", entityType: "discount", entityId: id, ip: clientIp(req) });
    return rows[0];
  });
}
