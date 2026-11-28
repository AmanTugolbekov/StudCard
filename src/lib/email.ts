export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

export async function sendEmail(message: EmailMessage): Promise<void> {
  const webhook = process.env.EMAIL_WEBHOOK_URL;
  if (!webhook) {
    // MVP fallback: no provider configured. Keep an in-app notification; email is not sent.
    console.warn("EMAIL_WEBHOOK_URL not configured; email not sent", { to: message.to, subject: message.subject });
    return;
  }
  const res = await fetch(webhook, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(message),
  });
  if (!res.ok) throw new Error(`Email webhook failed: ${res.status}`);
}
