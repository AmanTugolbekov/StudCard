export type CommissionBase = "final_amount" | "original_amount";

export type CommissionInput = {
  originalAmount: number;
  discountPercent: number; // 0-100
  finalAmount: number;
  commissionRatePercent: number; // e.g. 5 = 5%
  commissionBase: CommissionBase;
};

export type CommissionResult = {
  originalAmount: number;
  discountPercent: number;
  discountAmount: number;
  finalAmount: number;
  commissionBaseAmount: number;
  commissionRatePercent: number;
  commissionAmount: number;
  netAmount: number;
};

export function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function computeDiscount(originalAmount: number, discountPercent: number): { discountAmount: number; finalAmount: number } {
  const discount = Math.max(0, Math.min(100, discountPercent));
  const discountAmount = roundMoney(originalAmount * (discount / 100));
  const finalAmount = roundMoney(originalAmount - discountAmount);
  return { discountAmount, finalAmount };
}

export function computeCommission(input: CommissionInput): CommissionResult {
  const originalAmount = roundMoney(Math.max(0, input.originalAmount));
  const discountPercent = roundMoney(Math.max(0, Math.min(100, input.discountPercent)));
  const { discountAmount, finalAmount } = computeDiscount(originalAmount, discountPercent);
  const commissionBaseAmount = roundMoney(input.commissionBase === "original_amount" ? originalAmount : finalAmount);
  const commissionRatePercent = roundMoney(Math.max(0, input.commissionRatePercent));
  const commissionAmount = roundMoney(commissionBaseAmount * (commissionRatePercent / 100));
  const netAmount = roundMoney(finalAmount - commissionAmount);
  return {
    originalAmount,
    discountPercent,
    discountAmount,
    finalAmount,
    commissionBaseAmount,
    commissionRatePercent,
    commissionAmount,
    netAmount,
  };
}
