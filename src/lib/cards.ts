export type CardCheck = {
  cardId: string;
  cardPublicId: string;
  studentUserId: string;
  studentVerificationStatus: string;
  cardStatus: string;
  cardExpiresAt: Date | null;
  subscriptionStatus: string | null;
  subscriptionExpiresAt: Date | null;
  studentName: string | null;
  university: string | null;
  active: boolean;
};

export async function checkCardByPublicId(client: { query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }> }, cardPublicId: string, partnerId: string): Promise<CardCheck | null> {
  const { rows } = await client.query(
    `SELECT
       c.id AS card_id, c.card_public_id, c.status AS card_status, c.expires_at AS card_expires_at,
       s.user_id AS student_user_id, s.verification_status AS student_verification_status,
       s.first_name_encrypted, s.last_name_encrypted, u.name AS university,
       sub.status AS subscription_status, sub.expires_at AS subscription_expires_at
     FROM cards c
     JOIN students s ON s.user_id = c.student_id
     LEFT JOIN universities u ON u.id = s.university_id
     LEFT JOIN LATERAL (
       SELECT status, expires_at FROM subscriptions WHERE student_id=s.user_id ORDER BY expires_at DESC NULLS LAST LIMIT 1
     ) sub ON true
     WHERE c.card_public_id=$1
     LIMIT 1`,
    [cardPublicId]
  );
  if (!rows[0]) return null;
  const r = rows[0] as Record<string, unknown>;

  const partnerRows = (await client.query(`SELECT verification_status, active FROM partners WHERE id=$1`, [partnerId])).rows as Record<string, unknown>[];
  const partnerOk = partnerRows[0]?.verification_status === "verified" && partnerRows[0]?.active === true;

  const cardExpires = r.card_expires_at ? new Date(r.card_expires_at as string) : null;
  const subExpires = r.subscription_expires_at ? new Date(r.subscription_expires_at as string) : null;
  const now = Date.now();
  const cardActive = r.card_status === "active" && (!cardExpires || cardExpires.getTime() > now);
  const subscriptionActive = r.subscription_status === "active" && (!subExpires || subExpires.getTime() > now);
  const studentOk = r.student_verification_status === "verified";

  return {
    cardId: r.card_id as string,
    cardPublicId: r.card_public_id as string,
    studentUserId: r.student_user_id as string,
    studentVerificationStatus: r.student_verification_status as string,
    cardStatus: r.card_status as string,
    cardExpiresAt: cardExpires,
    subscriptionStatus: (r.subscription_status as string | null) ?? null,
    subscriptionExpiresAt: subExpires,
    studentName: null, // caller can decrypt if needed
    university: (r.university as string | null) ?? null,
    active: partnerOk && cardActive && subscriptionActive && studentOk,
  };
}
