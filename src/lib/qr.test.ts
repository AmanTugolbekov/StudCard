import { describe, it, expect, beforeAll } from "vitest";
import { createQrToken, verifyQrToken } from "./qr";

beforeAll(() => { process.env.QR_SECRET = "test-qr-secret"; });

describe("QR signing", () => {
  it("creates and verifies a signed token", () => {
    const token = createQrToken("sc-card-123");
    const verified = verifyQrToken(token);
    expect(verified.ok).toBe(true);
    expect(verified.payload?.cardPublicId).toBe("sc-card-123");
    expect(verified.payload?.nonce).toBeTruthy();
  });

  it("rejects tampered token", () => {
    const token = createQrToken("sc-card-123");
    const parts = token.split(".");
    const tampered = `${parts[0]}.${parts[1]}.${"x".repeat(parts[2].length)}`;
    expect(verifyQrToken(tampered).ok).toBe(false);
  });

  it("rejects invalid format", () => {
    expect(verifyQrToken("not-a-token").ok).toBe(false);
  });
});
