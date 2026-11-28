import { createHmac, randomBytes } from "node:crypto";
import QRCode from "qrcode";
import { qrSecret, safeEqual } from "./crypto";

export type QrPayload = {
  v: 1;
  cardPublicId: string;
  nonce: string;
  issuedAt: string; // ISO
};

export function signQrPayload(payload: QrPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", qrSecret()).update(body).digest("base64url");
  return `sc1.${body}.${signature}`;
}

export function verifyQrToken(token: string): { ok: boolean; payload?: QrPayload; reason?: string } {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "sc1") return { ok: false, reason: "invalid_format" };
  const [, body, signature] = parts;
  const expected = createHmac("sha256", qrSecret()).update(body).digest("base64url");
  if (!safeEqual(signature, expected)) return { ok: false, reason: "invalid_signature" };
  let payload: QrPayload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as QrPayload;
  } catch {
    return { ok: false, reason: "invalid_payload" };
  }
  if (payload.v !== 1 || !payload.cardPublicId || !payload.nonce || !payload.issuedAt) return { ok: false, reason: "invalid_payload" };
  return { ok: true, payload };
}

export function createQrToken(cardPublicId: string): string {
  const payload: QrPayload = {
    v: 1,
    cardPublicId,
    nonce: randomBytes(16).toString("base64url"),
    issuedAt: new Date().toISOString(),
  };
  return signQrPayload(payload);
}

export async function qrCodeDataUrl(token: string): Promise<string> {
  return QRCode.toDataURL(token, { errorCorrectionLevel: "M", margin: 1, width: 320 });
}
