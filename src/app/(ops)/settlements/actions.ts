"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { calcPay } from "@/lib/pay";
import { notify } from "@/lib/notifications";

// Settlement statuses where a load counts as "completed" and earns driver pay.
const SETTLEABLE = ["DELIVERED", "POD_RECEIVED", "INVOICED", "PAID"];

function loadEarnedDate(load: { deliveredAt: Date | null; createdAt: Date }): Date {
  return load.deliveredAt ?? load.createdAt;
}

/** Build a finalized settlement for a driver over a pay period from completed,
 *  not-yet-settled loads. Each line uses the driver's current split. */
export async function generateSettlement(formData: FormData) {
  const driverId = Number(formData.get("driverId"));
  const start = new Date(String(formData.get("periodStart")));
  const end = new Date(String(formData.get("periodEnd")));
  if (!driverId || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return;
  // Include the whole end day.
  end.setHours(23, 59, 59, 999);

  const driver = await prisma.driver.findUnique({ where: { id: driverId } });
  if (!driver) return;

  const candidates = await prisma.load.findMany({
    where: {
      driverId,
      status: { in: SETTLEABLE },
      settlementItem: { is: null },
    },
  });

  const inPeriod = candidates.filter((l) => {
    const d = loadEarnedDate(l);
    return d >= start && d <= end;
  });

  if (inPeriod.length === 0) {
    await notify({
      subject: "No loads to settle",
      body: `No completed, unsettled loads for ${driver.name} in that period.`,
    });
    return;
  }

  let gross = 0,
    driverPay = 0,
    companyKeep = 0;
  const items = inPeriod.map((l) => {
    const p = calcPay(l.agreedRate, driver.driverSplitPct);
    gross += l.agreedRate;
    driverPay += p.driverPay;
    companyKeep += p.companyKeep;
    return {
      loadId: l.id,
      grossRate: l.agreedRate,
      splitPct: p.driverPct,
      driverPay: p.driverPay,
      companyKeep: p.companyKeep,
    };
  });

  const settlement = await prisma.settlement.create({
    data: {
      driverId,
      periodStart: start,
      periodEnd: end,
      status: "FINALIZED",
      totalGross: Math.round(gross * 100) / 100,
      totalDriverPay: Math.round(driverPay * 100) / 100,
      totalCompanyKeep: Math.round(companyKeep * 100) / 100,
      items: { create: items },
    },
  });

  revalidatePath("/settlements");
  revalidatePath(`/settlements/${settlement.id}`);
}

export async function markSettlementPaid(formData: FormData) {
  const id = Number(formData.get("settlementId"));
  if (!id) return;
  await prisma.settlement.update({
    where: { id },
    data: { status: "PAID", paidAt: new Date() },
  });
  revalidatePath("/settlements");
  revalidatePath(`/settlements/${id}`);
}

/** Delete a settlement (releases its loads back to the unsettled pool). */
export async function deleteSettlement(formData: FormData) {
  const id = Number(formData.get("settlementId"));
  if (!id) return;
  await prisma.settlementItem.deleteMany({ where: { settlementId: id } });
  await prisma.settlement.delete({ where: { id } });
  revalidatePath("/settlements");
}
