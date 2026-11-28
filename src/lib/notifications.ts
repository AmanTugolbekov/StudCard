import { pool } from "./db";
import { sendEmail } from "./email";

export async function notify(params: {
  userId: string;
  channel: "in_app" | "email";
  type: string;
  payload: Record<string, unknown>;
  emailTo?: string | null;
  emailSubject?: string;
  emailText?: string;
}): Promise<void> {
  const { rows } = await pool.query(
    `INSERT INTO notifications (user_id, channel, type, payload, status)
     VALUES ($1,$2,$3,$4::jsonb,'pending')
     RETURNING id`,
    [params.userId, params.channel, params.type, JSON.stringify(params.payload)]
  );
  const id = rows[0].id as string;
  if (params.channel === "email" && params.emailTo && params.emailSubject && params.emailText) {
    await sendEmail({ to: params.emailTo, subject: params.emailSubject, text: params.emailText });
    await pool.query(`UPDATE notifications SET status='sent', sent_at=now() WHERE id=$1`, [id]);
  } else {
    await pool.query(`UPDATE notifications SET status='sent', sent_at=now() WHERE id=$1`, [id]);
  }
}
