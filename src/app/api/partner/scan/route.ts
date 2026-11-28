import { NextRequest } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { getSession, requireRole, requireCsrf, clientIp, HttpError } from "@/lib/auth";
import { handle } from "@/lib/api";
import { verifyQrToken } from "@/lib/qr";
import { checkCardByPublicId } from "@/lib/cards";

const schema = z.object({
  qrToken: z.string().optional(),
  cardPublicId: z.string().optional(),
}).refine((v) => !!v.qrToken || !!v.cardPublicId, { message: "qrToken or cardPublicId required" });

export async function POST(req: NextRequest) {
  return handle(req, async () => {
    const session = await getSession(req);
    if (!session) throw new HttpError(401, "UNAUTHENTICATED", "Нужно войти");
    await requireCsrf(req, session);
    const user = await requireRole(req, "partner");

    const { rows: p } = await pool.query(`SELECT id FROM partners WHERE user_id=$1`, [user.id]);
    const partnerId = p[0]?.id as string | undefined;
    if (!partnerId) throw new HttpError(404, "NO_PARTNER", "Партнёр не найден");

    const body = schema.parse(await req.json());
    let cardPublicId = body.cardPublicId;
    let qrVerified = false;
    if (body.qrToken) {
      const verified = verifyQrToken(body.qrToken);
      if (!verified.ok || !verified.payload) return { ok: false, active: false, reason: verified.reason ?? "invalid_qr" };
      cardPublicId = verified.payload.cardPublicId;
      qrVerified = true;
    }
    if (!cardPublicId) return { ok: false, active: false, reason: "no_card" };

    const check = await checkCardByPublicId(pool as never, cardPublicId, partnerId);
    if (!check) return { ok: false, active: false, reason: "card_not_found" };

    const { rows: discounts } = await pool.query(
      `SELECT id, title, percent FROM discounts WHERE partner_id=$1 AND active=true AND (starts_at IS NULL OR starts_at<=now()) AND (ends_at IS NULL OR ends_at>now()) ORDER BY percent DESC`,
      [partnerId]
    );

    return {
      ok: check.active,
      active: check.active,
      qrVerified,
      cardPublicId: check.cardPublicId,
      university: check.university,
      subscriptionActive: check.subscriptionStatus === "active" && (!check.subscriptionExpiresAt || check.subscriptionExpiresAt.getTime() > Date.now()),
      discounts,
    };
  });
}
