import { randomBytes } from "node:crypto";

function b64(): string {
  return randomBytes(32).toString("base64");
}

const env = {
  SESSION_SECRET: b64(),
  DATA_ENCRYPTION_KEY: b64(),
  PII_HASH_SECRET: b64(),
  QR_SECRET: b64(),
};

for (const [k, v] of Object.entries(env)) {
  console.log(`${k}=${v}`);
}
