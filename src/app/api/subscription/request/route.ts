import { NextRequest } from "next/server";
import { pool, withTransaction } from "@/lib/db";
import { getSession, requireRole, requireCsrf, clientIp, HttpError } from "@/lib/auth";
import { handle } from "@/lib/api";
import { getSetting } from "@/lib/settings";
import { audit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  return handle(req, async () => {
    const session = await getSession(req);
    if (!session) throw new HttpError(401, "UNAUTHENTICATED", "Нужно войти");
    await requireCsrf(req, session);
    const user = await requireRole(req, "student");

    const { rows: st } = await pool.query(`SELECT verification_status FROM students WHERE user_id=$1`, [user.id]);
    if (st[0]?.verification_status !== "verified") throw new HttpError(403, "NOT_VERIFIED", "Студент не подтверждён");

    const price = Number(await getSetting("subscription_price", process.env.SUBSCRIPTION_PRICE ?? "1000"));
    const currency = await getSetting("currency", process.env.CURRENCY ?? "RUB");
    const termDays = Number(await getSetting("subscription_term_days", "30"));

    const subscriptionId = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO subscriptions (student_id, plan, status, price, currency, payment_status)
         VALUES ($1,'monthly','pending',$2,$3,'pending')
         RETURNING id`,
        [user.id, price, currency]
      );
      const id = rows[0].id as string;
      await client.query(
        `INSERT INTO payments (subscription_id, student_id, amount, currency, method, status)
         VALUES ($1,$2,$3,$4,'manual','pending')`,
        [id, user.id, price, currency]
      );
      await client.query(
        `INSERT INTO notifications (user_id, channel, type, payload, status)
         VALUES ($1,'in_app','subscription_pending',$2::jsonb,'sent')`,
        [user.id, JSON.stringify({ subscriptionId: id, price, currency, termDays })]
      );
      return id;
    });

    await audit({ actorUserId: user.id, actorRole: "student", action: "subscription_requested", entityType: "subscription", entityId: subscriptionId, ip: clientIp(req) });
    return { subscriptionId, status: "pending", price, currency, termDays, message: "Оплата ожидает подтверждения администратора." };
  });
}
