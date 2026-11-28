import { NextRequest } from "next/server";
import { pool } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/api";
import { decryptString } from "@/lib/crypto";
import { createQrToken, qrCodeDataUrl } from "@/lib/qr";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    const user = await requireRole(req, "student");
    const { rows } = await pool.query(
      `SELECT
         s.first_name_encrypted, s.last_name_encrypted,
         u.name AS university_name,
         c.id AS card_id, c.card_public_id, c.status AS card_status, c.expires_at AS card_expires_at,
         sub.id AS subscription_id, sub.status AS subscription_status, sub.expires_at AS subscription_expires_at, sub.payment_status
       FROM students s
       LEFT JOIN universities u ON u.id = s.university_id
       LEFT JOIN cards c ON c.student_id = s.user_id AND c.status='active'
       LEFT JOIN subscriptions sub ON sub.student_id = s.user_id AND sub.status='active'
       WHERE s.user_id = $1
       ORDER BY c.issued_at DESC, sub.expires_at DESC
       LIMIT 1`,
      [user.id]
    );
    const r = rows[0] as Record<string, unknown> | undefined;
    if (!r) return { active: false };

    const subscriptionActive =
      r.subscription_status === "active" &&
      (!r.subscription_expires_at || new Date(r.subscription_expires_at as string).getTime() > Date.now());
    const cardActive = r.card_status === "active" && (!r.card_expires_at || new Date(r.card_expires_at as string).getTime() > Date.now());
    const active = subscriptionActive && cardActive;

    let qrDataUrl: string | null = null;
    let qrToken: string | null = null;
    if (active && r.card_public_id) {
      qrToken = createQrToken(r.card_public_id as string);
      qrDataUrl = await qrCodeDataUrl(qrToken);
    }

    return {
      active,
      subscriptionActive,
      cardActive,
      student: {
        firstName: r.first_name_encrypted ? decryptString(r.first_name_encrypted as string) : null,
        lastName: r.last_name_encrypted ? decryptString(r.last_name_encrypted as string) : null,
        university: r.university_name ?? null,
      },
      card: r.card_id
        ? {
            id: r.card_id,
            cardPublicId: r.card_public_id,
            status: r.card_status,
            expiresAt: r.card_expires_at,
          }
        : null,
      subscription: r.subscription_id
        ? {
            id: r.subscription_id,
            status: r.subscription_status,
            expiresAt: r.subscription_expires_at,
            paymentStatus: r.payment_status,
          }
        : null,
      qrToken,
      qrDataUrl,
    };
  });
}
