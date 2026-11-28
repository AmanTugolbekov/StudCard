import { describe, it, expect } from "vitest";
import { computeCommission, computeDiscount, roundMoney } from "./commission";

describe("commission", () => {
  it("rounds money to 2 decimals", () => {
    expect(roundMoney(1.005)).toBe(1.01);
    expect(roundMoney(1.004)).toBe(1);
  });

  it("computes discount", () => {
    expect(computeDiscount(100, 10)).toEqual({ discountAmount: 10, finalAmount: 90 });
  });

  it("computes commission on final amount", () => {
    const r = computeCommission({ originalAmount: 100, discountPercent: 10, finalAmount: 90, commissionRatePercent: 5, commissionBase: "final_amount" });
    expect(r.discountAmount).toBe(10);
    expect(r.finalAmount).toBe(90);
    expect(r.commissionBaseAmount).toBe(90);
    expect(r.commissionAmount).toBe(4.5);
    expect(r.netAmount).toBe(85.5);
  });

  it("computes commission on original amount", () => {
    const r = computeCommission({ originalAmount: 100, discountPercent: 10, finalAmount: 90, commissionRatePercent: 5, commissionBase: "original_amount" });
    expect(r.commissionBaseAmount).toBe(100);
    expect(r.commissionAmount).toBe(5);
  });
});
