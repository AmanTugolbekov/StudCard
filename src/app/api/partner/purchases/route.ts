import { NextRequest } from "next/server";
import { z } from "zod";
import { pool, withTransaction } from "@/lib/db";
import { getSession, requireRole, requireCsrf, clientIp, HttpError } from "@/lib/auth";
import { handle } from "@/lib/api";
import { verifyQrToken } from "@/lib/qr";
import { checkCardByPublicId } from "@/lib/cards";
import { computeCommission, roundMoney } from "@/lib/commission";
import { audit } from "@/lib/audit";

const schema = z.object({
  qrToken: z.string().min(1),
  originalAmount: z.number().min(0),
  currency: z.string().min(1).max(10).default("RUB"),
  discountId: z.string().uuid().optional(),
  discountPercent: z.number().min(0).max(100).optional(),
  idempotencyKey: z.string().min(8).max(200),
});

export async function POST(req: NextRequest) {
  return handle(req, async () => {
    const session = await getSession(req);
    if (!session) throw new HttpError(401, "UNAUTHENTICATED", "Нужно войти");
    await requireCsrf(req, session);
    const user = await requireRole(req, "partner");
    const body = schema.parse(await req.json());

    const verifiedQr = verifyQrToken(body.qrToken);
    if (!verifiedQr.ok || !verifiedQr.payload) throw new HttpError(400, "INVALID_QR", `Неверный QR: ${verifiedQr.reason ?? ""}`);
    const cardPublicId = verifiedQr.payload.cardPublicId;

    const { rows: p } = await pool.query(`SELECT id FROM partners WHERE user_id=$1`, [user.id]);
    const partnerId = p[0]?.id as string | undefined;
    if (!partnerId) throw new HttpError(404, "NO_PARTNER", "Партнёр не найден");

    // Fast idempotency check.
    const { rows: existing } = await pool.query(`SELECT id FROM purchases WHERE idempotency_key=$1 LIMIT 1`, [body.idempotencyKey]);
    if (existing[0]) {
      const { rows: tx } = await pool.query(`SELECT * FROM transactions WHERE purchase_id=$1`, [existing[0].id as string]);
      return { duplicate: true, purchaseId: existing[0].id, transaction: tx[0] ?? null };
    }

    const result = await withTransaction(async (client) => {
      // Re-check idempotency inside transaction.
      const { rows: dup } = await client.query(`SELECT id FROM purchases WHERE idempotency_key=$1 FOR UPDATE`, [body.idempotencyKey]);
      if (dup[0]) {
        const { rows: tx } = await client.query(`SELECT * FROM transactions WHERE purchase_id=$1`, [dup[0].id as string]);
        return { duplicate: true, purchaseId: dup[0].id as string, transaction: tx[0] ?? null };
      }

      const check = await checkCardByPublicId(client as never, cardPublicId, partnerId);
      if (!check || !check.active) throw new HttpError(403, "CARD_NOT_ACTIVE", "Карта или подписка не активна");

      // Lock card to prevent concurrent duplicate purchases on same scan.
      await client.query(`SELECT id FROM cards WHERE id=$1 FOR UPDATE`, [check.cardId]);

      let discountPercent = body.discountPercent ?? 0;
      let discountId: string | null = null;
      if (body.discountId) {
        const { rows: d } = await client.query(
          `SELECT id, percent FROM discounts WHERE id=$1 AND partner_id=$2 AND active=true AND (starts_at IS NULL OR starts_at<=now()) AND (ends_at IS NULL OR ends_at>now())`,
          [body.discountId, partnerId]
        );
        if (!d[0]) throw new HttpError(400, "DISCOUNT_NOT_FOUND", "Скидка не найдена или неактивна");
        discountPercent = Number(d[0].percent);
        discountId = d[0].id as string;
      }

      const { rows: cs } = await client.query(
        `SELECT rate_percent, commission_base FROM commission_settings WHERE effective_from<=now() AND (effective_to IS NULL OR effective_to>now()) ORDER BY effective_from DESC LIMIT 1`
      );
      const commissionRate = Number(cs[0]?.rate_percent ?? process.env.COMMISSION_RATE_PERCENT ?? 5);
      const commissionBase = (cs[0]?.commission_base as "final_amount" | "original_amount" | undefined) ?? (process.env.COMMISSION_BASE as "final_amount" | "original_amount" | undefined) ?? "final_amount";

      const calc = computeCommission({
        originalAmount: roundMoney(body.originalAmount),
        discountPercent,
        finalAmount: roundMoney(body.originalAmount * (1 - Math.max(0, Math.min(100, discountPercent)) / 100)),
        commissionRatePercent: commissionRate,
        commissionBase,
      });

      const { rows: purchase } = await client.query(
        `INSERT INTO purchases (partner_id, student_id, card_id, discount_id, original_amount, discount_percent, discount_amount, final_amount, currency, idempotency_key, status, created_by_partner_user_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'confirmed',$11)
         RETURNING id`,
        [
          partnerId,
          check.studentUserId,
          check.cardId,
          discountId,
          calc.originalAmount,
          calc.discountPercent,
          calc.discountAmount,
          calc.finalAmount,
          body.currency,
          body.idempotencyKey,
          user.id,
        ]
      );
      const purchaseId = purchase[0].id as string;

      const { rows: tx } = await client.query(
        `INSERT INTO transactions (purchase_id, partner_id, student_id, type, amount, commission_base, commission_rate, commission_amount, net_amount, status)
         VALUES ($1,$2,$3,'commission',$4,$5,$6,$7,$8,'recorded')
         RETURNING *`,
        [purchaseId, partnerId, check.studentUserId, calc.finalAmount, calc.commissionBaseAmount, calc.commissionRatePercent, calc.commissionAmount, calc.netAmount]
      );

      await client.query(
        `INSERT INTO notifications (user_id, channel, type, payload, status)
         VALUES ($1,'in_app','purchase',$2::jsonb,'sent')`,
        [check.studentUserId, JSON.stringify({ purchaseId, partnerId, finalAmount: calc.finalAmount, discountPercent: calc.discountPercent })]
      );

      return { duplicate: false, purchaseId, purchase: { originalAmount: calc.originalAmount, discountPercent: calc.discountPercent, discountAmount: calc.discountAmount, finalAmount: calc.finalAmount, commissionAmount: calc.commissionAmount, netAmount: calc.netAmount }, transaction: tx[0] };
    });

    await audit({ actorUserId: user.id, actorRole: "partner", action: "confirm_purchase", entityType: "purchase", entityId: (result as { purchaseId?: string }).purchaseId ?? null, ip: clientIp(req), metadata: { idempotencyKey: body.idempotencyKey } });
    return result;
  });
}
