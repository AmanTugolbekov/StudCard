import { NextRequest } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { getSession, requireRole, requireCsrf, clientIp, HttpError } from "@/lib/auth";
import { handle } from "@/lib/api";
import { audit } from "@/lib/audit";

async function partnerFor(userId: string): Promise<{ id: string; verification_status: string; active: boolean }> {
  const { rows } = await pool.query(`SELECT id, verification_status, active FROM partners WHERE user_id=$1 LIMIT 1`, [userId]);
  if (!rows[0]) throw new HttpError(404, "NO_PARTNER", "Партнёр не найден");
  return rows[0] as { id: string; verification_status: string; active: boolean };
}

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    const user = await requireRole(req, "partner");
    const partner = await partnerFor(user.id);
    const { rows } = await pool.query(`SELECT * FROM discounts WHERE partner_id=$1 ORDER BY created_at DESC`, [partner.id]);
    return { partner, discounts: rows };
  });
}

const createSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  percent: z.number().min(0).max(100),
  startsAt: z.string().datetime().optional().or(z.literal("")),
  endsAt: z.string().datetime().optional().or(z.literal("")),
  terms: z.string().trim().max(1000).optional().or(z.literal("")),
  active: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  return handle(req, async () => {
    const session = await getSession(req);
    if (!session) throw new HttpError(401, "UNAUTHENTICATED", "Нужно войти");
    await requireCsrf(req, session);
    const user = await requireRole(req, "partner");
    const partner = await partnerFor(user.id);
    if (partner.verification_status !== "verified" || !partner.active) throw new HttpError(403, "PARTNER_NOT_VERIFIED", "Партнёр не подтверждён");
    const body = createSchema.parse(await req.json());

    const { rows } = await pool.query(
      `INSERT INTO discounts (partner_id, title, description, percent, starts_at, ends_at, terms, active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [
        partner.id,
        body.title,
        body.description || null,
        body.percent,
        body.startsAt || null,
        body.endsAt || null,
        body.terms || null,
        body.active,
      ]
    );
    await audit({ actorUserId: user.id, actorRole: "partner", action: "create_discount", entityType: "discount", entityId: rows[0].id as string, ip: clientIp(req) });
    return rows[0];
  });
}
