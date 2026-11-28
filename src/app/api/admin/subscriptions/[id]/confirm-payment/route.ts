import { NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { withTransaction } from "@/lib/db";
import { getSession, requireRole, requireCsrf, clientIp, HttpError } from "@/lib/auth";
import { handle } from "@/lib/api";
import { getSetting } from "@/lib/settings";
import { audit } from "@/lib/audit";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(req, async () => {
    const session = await getSession(req);
    if (!session) throw new HttpError(401, "UNAUTHENTICATED", "Нужно войти");
    await requireCsrf(req, session);
    const admin = await requireRole(req, "admin");
    const { id } = await ctx.params;
    const termDays = Number(await getSetting("subscription_term_days", "30"));

    const result = await withTransaction(async (client) => {
      const { rows } = await client.query(`SELECT id, student_id FROM subscriptions WHERE id=$1 FOR UPDATE`, [id]);
      const sub = rows[0] as { id: string; student_id: string } | undefined;
      if (!sub) throw new HttpError(404, "NOT_FOUND", "Подписка не найдена");

      await client.query(
        `UPDATE subscriptions
         SET status='active', payment_status='paid', started_at=now(), expires_at=now() + make_interval(days => $2::int), renewed_at=now(), updated_at=now()
         WHERE id=$1`,
        [id, termDays]
      );
      await client.query(
        `UPDATE payments SET status='paid', admin_confirmed_by=$2, paid_at=now() WHERE subscription_id=$1 AND status='pending'`,
        [id, admin.id]
      );

      const cardPublicId = `sc-${randomBytes(16).toString("base64url")}`;
      const { rows: existingCard } = await client.query(`SELECT id FROM cards WHERE student_id=$1 AND status='active' FOR UPDATE`, [sub.student_id]);
      let cardId: string;
      if (existingCard[0]) {
        cardId = existingCard[0].id as string;
        await client.query(`UPDATE cards SET status='active', expires_at=now() + make_interval(days => $2::int) WHERE id=$1`, [cardId, termDays]);
      } else {
        const { rows: c } = await client.query(
          `INSERT INTO cards (card_public_id, student_id, status, expires_at)
           VALUES ($1,$2,'active', now() + make_interval(days => $3::int))
           RETURNING id`,
          [cardPublicId, sub.student_id, termDays]
        );
        cardId = c[0].id as string;
      }

      await client.query(
        `INSERT INTO notifications (user_id, channel, type, payload, status)
         VALUES ($1,'in_app','subscription_active',$2::jsonb,'sent')`,
        [sub.student_id, JSON.stringify({ subscriptionId: id, cardId, termDays })]
      );

      return { subscriptionId: id, cardId, termDays };
    });

    await audit({ actorUserId: admin.id, actorRole: "admin", action: "confirm_subscription_payment", entityType: "subscription", entityId: id, ip: clientIp(req) });
    return result;
  });
}
