import { createCipheriv, createDecipheriv, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";

const AES_ALGO = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function getKey(name: string, fallback?: string): Buffer {
  const raw = process.env[name] ?? fallback;
  if (!raw) {
    throw new Error(`${name} is not configured`);
  }
  // Accept base64 or hex 32-byte keys; derive a 32-byte key from any string as a development fallback.
  if (/^[0-9a-f]{64}$/i.test(raw)) return Buffer.from(raw, "hex");
  try {
    const b64 = Buffer.from(raw, "base64");
    if (b64.length === 32) return b64;
  } catch {
    // fall through
  }
  return scryptSync(raw, `studcard:${name}`, 32);
}

export function dataKey(): Buffer {
  return getKey("DATA_ENCRYPTION_KEY", process.env.NODE_ENV === "production" ? undefined : "dev-only-insecure-data-key-change-me");
}

export function piiHashSecret(): string {
  const v = process.env.PII_HASH_SECRET ?? (process.env.NODE_ENV === "production" ? undefined : "dev-only-insecure-pii-hash-secret");
  if (!v) throw new Error("PII_HASH_SECRET is not configured");
  return v;
}

export function qrSecret(): string {
  const v = process.env.QR_SECRET ?? (process.env.NODE_ENV === "production" ? undefined : "dev-only-insecure-qr-secret");
  if (!v) throw new Error("QR_SECRET is not configured");
  return v;
}

export function sessionSecret(): string {
  const v = process.env.SESSION_SECRET ?? (process.env.NODE_ENV === "production" ? undefined : "dev-only-insecure-session-secret");
  if (!v) throw new Error("SESSION_SECRET is not configured");
  return v;
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function encryptString(plain: string): string {
  if (plain === null || plain === undefined) return plain;
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(AES_ALGO, dataKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

export function decryptString(enc: string): string {
  if (enc === null || enc === undefined || enc === "") return enc;
  const buf = Buffer.from(enc, "base64");
  if (buf.length < IV_LENGTH + AUTH_TAG_LENGTH) throw new Error("Invalid encrypted payload");
  const iv = buf.subarray(0, IV_LENGTH);
  const tag = buf.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const data = buf.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
  const decipher = createDecipheriv(AES_ALGO, dataKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function encryptBuffer(plain: Buffer): Buffer {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(AES_ALGO, dataKey(), iv);
  const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]);
}

export function decryptBuffer(enc: Buffer): Buffer {
  if (enc.length < IV_LENGTH + AUTH_TAG_LENGTH) throw new Error("Invalid encrypted buffer");
  const iv = enc.subarray(0, IV_LENGTH);
  const tag = enc.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const data = enc.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
  const decipher = createDecipheriv(AES_ALGO, dataKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

export function hashLookup(value: string): string {
  return createHmac("sha256", piiHashSecret()).update(value.trim().toLowerCase()).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
