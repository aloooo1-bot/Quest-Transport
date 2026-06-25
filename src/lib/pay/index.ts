import { PAY_TYPES, type PayType } from "@/lib/constants";

// Driver settlement math. Pay-type drives the default split; the actual percent
// lives on the driver record (driverSplitPct) so it can be overridden per driver.

export interface PayResult {
  driverPct: number;
  companyPct: number;
  driverPay: number;
  companyKeep: number;
}

/** Default driver share for a pay type (owner-op 80, company 60, owner-self 100). */
export function defaultSplitForPayType(payType: string): number {
  return PAY_TYPES[payType as PayType]?.defaultSplit ?? 80;
}

/**
 * Compute driver pay and company keep for one load's gross linehaul.
 *   driverPay   = gross * split%
 *   companyKeep = gross - driverPay
 */
export function calcPay(grossRate: number, driverSplitPct: number): PayResult {
  const driverPct = clampPct(driverSplitPct);
  const companyPct = 100 - driverPct;
  const driverPay = round2((grossRate * driverPct) / 100);
  const companyKeep = round2(grossRate - driverPay);
  return { driverPct, companyPct, driverPay, companyKeep };
}

function clampPct(p: number): number {
  if (Number.isNaN(p)) return 0;
  return Math.max(0, Math.min(100, p));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
