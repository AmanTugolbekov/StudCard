import { NextRequest } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { getSession, requireRole, requireCsrf, clientIp, HttpError } from "@/lib/auth";
import { handle } from "@/lib/api";
import { setSetting } from "@/lib/settings";
import { audit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    await requireRole(req, "admin");
    const { rows } = await pool.query(`SELECT key, value FROM app_settings ORDER BY key`);
    const commission = await pool.query(`SELECT rate_percent, commission_base, commission_payer FROM commission_settings ORDER BY effective_from DESC LIMIT 1`);
    return { settings: rows, commission: commission.rows[0] ?? null };
  });
}

const schema = z.object({
  subscriptionPrice: z.number().min(0).optional(),
  currency: z.string().min(1).max(10).optional(),
  subscriptionTermDays: z.number().int().min(1).max(3650).optional(),
  commissionRatePercent: z.number().min(0).max(100).optional(),
  commissionBase: z.enum(["final_amount", "original_amount"]).optional(),
});

export async function PUT(req: NextRequest) {
  return handle(req, async () => {
    const session = await getSession(req);
    if (!session) throw new HttpError(401, "UNAUTHENTICATED", "Нужно войти");
    await requireCsrf(req, session);
    const admin = await requireRole(req, "admin");
    const body = schema.parse(await req.json());

    if (body.subscriptionPrice !== undefined) await setSetting("subscription_price", String(body.subscriptionPrice));
    if (body.currency !== undefined) await setSetting("currency", body.currency);
    if (body.subscriptionTermDays !== undefined) await setSetting("subscription_term_days", String(body.subscriptionTermDays));
    if (body.commissionRatePercent !== undefined || body.commissionBase !== undefined) {
      await pool.query(
        `INSERT INTO commission_settings (rate_percent, commission_base, commission_payer, created_by)
         VALUES (COALESCE($1, (SELECT rate_percent FROM commission_settings ORDER BY effective_from DESC LIMIT 1)), COALESCE($2, (SELECT commission_base FROM commission_settings ORDER BY effective_from DESC LIMIT 1)), 'partner', $3)`,
        [body.commissionRatePercent ?? null, body.commissionBase ?? null, admin.id]
      );
    }
    await audit({ actorUserId: admin.id, actorRole: "admin", action: "update_settings", entityType: "app_settings", entityId: "settings", ip: clientIp(req), metadata: body });
    return { updated: true };
  });
}
