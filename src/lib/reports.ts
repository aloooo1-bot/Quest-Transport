import { prisma } from "@/lib/db";

// Reporting aggregations. Completed = load has physically run and earned revenue.
const COMPLETED = ["DELIVERED", "POD_RECEIVED", "INVOICED", "PAID"];

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function earnedDate(l: { deliveredAt: Date | null; createdAt: Date }): Date {
  return l.deliveredAt ?? l.createdAt;
}
const r2 = (n: number) => Math.round(n * 100) / 100;
const div = (a: number, b: number) => (b > 0 ? a / b : 0);

// Cost attribution depends on the arrangement with the driver:
//  - Owner-operator: covers their own truck + fuel. The company bears no truck
//    cost; its margin is just the (1 − split) cut it keeps.
//  - Company driver: company owns the truck → bears fuel + financing/fixed, and
//    pays the driver their split.
//  - Owner self-driving: no payout leaves the company; it keeps revenue minus
//    that truck's costs.
const isOwnerOp = (payType: string) => payType.startsWith("OWNER_OP");
const isOwnerSelf = (payType: string) => payType === "OWNER_SELF";
/** True when the company (not an owner-op) bears this driver's truck costs. */
const companyBearsTruck = (payType: string) => !isOwnerOp(payType);
/** Driver payout that leaves the company (owner-self keeps it, so $0 expense). */
const payoutExpense = (gross: number, payType: string, splitPct: number) =>
  isOwnerSelf(payType) ? 0 : (gross * splitPct) / 100;

export interface DriverPnl {
  driverId: number;
  name: string;
  payType: string;
  truckUnit: string | null;
  /** True when the company bears this driver's truck costs (not an owner-op). */
  companyOwnsTruck: boolean;
  loads: number;
  miles: number;
  revenue: number;
  revPerMile: number;
  /** Payout that leaves the company (owner-op 80%, company 60%, owner-self $0). */
  driverPay: number;
  /** Truck costs the company bears: fuel + financing/fixed. $0 for owner-ops. */
  companyCosts: number;
  /** What the business keeps: revenue − driverPay − companyCosts. */
  companyNet: number;
  marginPct: number;
}

/**
 * Per-driver company P&L, with cost attribution that matches each arrangement
 * (see the helpers above). Owner-operators show the company's cut (e.g. 20%);
 * company-owned trucks carry the full fuel + financing burden.
 */
export async function perDriverPnl(): Promise<DriverPnl[]> {
  const drivers = await prisma.driver.findMany({
    where: { active: true },
    include: {
      loads: { where: { status: { in: COMPLETED } }, include: { truck: true } },
      truck: true, // assigned truck (DriverTruck relation)
    },
    orderBy: { name: "asc" },
  });

  return drivers.map((d) => {
    const bearsTruck = companyBearsTruck(d.payType);
    let revenue = 0,
      miles = 0,
      variableCost = 0;
    const months = new Set<string>();
    for (const l of d.loads) {
      revenue += l.agreedRate;
      miles += l.tripMiles ?? 0;
      if (bearsTruck) variableCost += (l.tripMiles ?? 0) * (l.truck?.costPerMile ?? 0);
      months.add(monthKey(earnedDate(l)));
    }
    const monthsActive = Math.max(1, months.size);
    const driverPay = r2(payoutExpense(revenue, d.payType, d.driverSplitPct));
    const fixed = bearsTruck
      ? ((d.truck?.monthlyFinancing ?? 0) + (d.truck?.fixedMonthlyCost ?? 0)) * monthsActive
      : 0;
    const companyCosts = r2(variableCost + fixed);
    const companyNet = r2(revenue - driverPay - companyCosts);
    return {
      driverId: d.id,
      name: d.name,
      payType: d.payType,
      truckUnit: d.truck?.unitNumber ?? null,
      companyOwnsTruck: bearsTruck,
      loads: d.loads.length,
      miles: Math.round(miles),
      revenue: r2(revenue),
      revPerMile: r2(div(revenue, miles)),
      driverPay,
      companyCosts,
      companyNet,
      marginPct: revenue > 0 ? r2((companyNet / revenue) * 100) : 0,
    };
  });
}

export interface MonthRow {
  month: string;
  revenue: number;
  driverPay: number;
  companyCosts: number; // company-borne fuel + fixed (company-owned trucks only)
  net: number;
  loads: number;
}

/** Company P&L by month (most recent first), with pay-type-aware cost attribution. */
export async function monthlyFleetPnl(monthsBack = 6): Promise<MonthRow[]> {
  const [loads, trucks] = await Promise.all([
    prisma.load.findMany({ where: { status: { in: COMPLETED } }, include: { driver: true, truck: true } }),
    prisma.truck.findMany({ where: { active: true }, include: { assignedDriver: true } }),
  ]);
  // Fixed cost is only the company's for trucks it owns (driver is not an owner-op).
  const companyFixedMonthly = trucks
    .filter((t) => t.assignedDriver && companyBearsTruck(t.assignedDriver.payType))
    .reduce((s, t) => s + t.monthlyFinancing + t.fixedMonthlyCost, 0);

  const byMonth = new Map<string, MonthRow>();
  for (const l of loads) {
    const key = monthKey(earnedDate(l));
    const row = byMonth.get(key) ?? {
      month: key,
      revenue: 0,
      driverPay: 0,
      companyCosts: companyFixedMonthly,
      net: 0,
      loads: 0,
    };
    const payType = l.driver?.payType ?? "OWNER_OP_80_20";
    row.revenue += l.agreedRate;
    if (l.driver) row.driverPay += payoutExpense(l.agreedRate, payType, l.driver.driverSplitPct);
    if (companyBearsTruck(payType)) row.companyCosts += (l.tripMiles ?? 0) * (l.truck?.costPerMile ?? 0);
    row.loads += 1;
    byMonth.set(key, row);
  }
  return [...byMonth.values()]
    .map((r) => ({
      ...r,
      revenue: r2(r.revenue),
      driverPay: r2(r.driverPay),
      companyCosts: r2(r.companyCosts),
      net: r2(r.revenue - r.driverPay - r.companyCosts),
    }))
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, monthsBack);
}

export interface LaneRow {
  lane: string;
  loads: number;
  avgRpm: number;
  revenue: number;
  miles: number;
}

/** Rate-per-mile by lane (state pair). */
export async function laneRpm(): Promise<LaneRow[]> {
  const loads = await prisma.load.findMany({ where: { status: { in: COMPLETED } } });
  const byLane = new Map<string, { loads: number; revenue: number; miles: number; rpmSum: number }>();
  for (const l of loads) {
    const key = `${l.originState} → ${l.destState}`;
    const cur = byLane.get(key) ?? { loads: 0, revenue: 0, miles: 0, rpmSum: 0 };
    cur.loads += 1;
    cur.revenue += l.agreedRate;
    cur.miles += l.tripMiles ?? 0;
    cur.rpmSum += l.ratePerMile ?? 0;
    byLane.set(key, cur);
  }
  return [...byLane.entries()]
    .map(([lane, v]) => ({
      lane,
      loads: v.loads,
      avgRpm: r2(div(v.rpmSum, v.loads)),
      revenue: r2(v.revenue),
      miles: Math.round(v.miles),
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

export interface BrokerRow {
  brokerId: number;
  company: string;
  quotes: number;
  accepted: number;
  countered: number;
  declined: number;
  acceptRate: number; // accepted / responded
  loads: number;
  revenue: number;
  avgDaysToPay: number | null;
}

/** Accept/decline/counter rates and revenue by broker. */
export async function brokerPerformance(): Promise<BrokerRow[]> {
  const brokers = await prisma.broker.findMany({
    include: {
      quotes: true,
      loads: { where: { status: { in: COMPLETED } } },
      invoices: { where: { status: "PAID" } },
    },
    orderBy: { companyName: "asc" },
  });

  return brokers
    .map((b) => {
      const accepted = b.quotes.filter((q) => q.status === "ACCEPTED").length;
      const countered = b.quotes.filter((q) => q.status === "COUNTERED").length;
      const declined = b.quotes.filter((q) => q.status === "DECLINED").length;
      const responded = accepted + countered + declined;
      const revenue = b.loads.reduce((s, l) => s + l.agreedRate, 0);

      const paid = b.invoices.filter((i) => i.paidAt);
      const avgDaysToPay = paid.length
        ? r2(
            paid.reduce((s, i) => s + (i.paidAt!.getTime() - i.issueDate.getTime()) / 86400000, 0) /
              paid.length,
          )
        : null;

      return {
        brokerId: b.id,
        company: b.companyName,
        quotes: b.quotes.length,
        accepted,
        countered,
        declined,
        acceptRate: responded ? r2((accepted / responded) * 100) : 0,
        loads: b.loads.length,
        revenue: r2(revenue),
        avgDaysToPay,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);
}

export interface PeriodTotals {
  revenue: number;
  driverPay: number;
  companyCosts: number; // company-borne fuel + fixed (company-owned trucks only)
  companyNet: number;
  loads: number;
  miles: number;
}

/** Headline company totals across all completed loads, pay-type-aware. */
export async function periodTotals(): Promise<PeriodTotals> {
  const [loads, trucks] = await Promise.all([
    prisma.load.findMany({ where: { status: { in: COMPLETED } }, include: { driver: true, truck: true } }),
    prisma.truck.findMany({ where: { active: true }, include: { assignedDriver: true } }),
  ]);
  let revenue = 0,
    driverPay = 0,
    variableCost = 0,
    miles = 0;
  const months = new Set<string>();
  for (const l of loads) {
    const payType = l.driver?.payType ?? "OWNER_OP_80_20";
    revenue += l.agreedRate;
    if (l.driver) driverPay += payoutExpense(l.agreedRate, payType, l.driver.driverSplitPct);
    if (companyBearsTruck(payType)) variableCost += (l.tripMiles ?? 0) * (l.truck?.costPerMile ?? 0);
    miles += l.tripMiles ?? 0;
    months.add(monthKey(earnedDate(l)));
  }
  // Fixed only for company-owned trucks (driver is not an owner-op).
  const companyFixedMonthly = trucks
    .filter((t) => t.assignedDriver && companyBearsTruck(t.assignedDriver.payType))
    .reduce((s, t) => s + t.monthlyFinancing + t.fixedMonthlyCost, 0);
  const companyCosts = r2(variableCost + companyFixedMonthly * Math.max(1, months.size));
  return {
    revenue: r2(revenue),
    driverPay: r2(driverPay),
    companyCosts,
    companyNet: r2(revenue - driverPay - companyCosts),
    loads: loads.length,
    miles: Math.round(miles),
  };
}
