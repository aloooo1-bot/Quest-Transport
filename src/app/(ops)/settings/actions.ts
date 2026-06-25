"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { defaultSplitForPayType } from "@/lib/pay";

function num(fd: FormData, key: string, fallback = 0): number {
  const v = Number(fd.get(key));
  return Number.isFinite(v) ? v : fallback;
}
function dateOrNull(fd: FormData, key: string): Date | null {
  const v = fd.get(key);
  if (!v) return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}
function revalAll() {
  revalidatePath("/settings");
  revalidatePath("/dashboard");
}

// ── Pricing settings ──────────────────────────────────────────────────────────
export async function updatePricingSettings(formData: FormData) {
  const data = {
    acceptFloorRpm: num(formData, "acceptFloorRpm", 2.3),
    counterFloorRpm: num(formData, "counterFloorRpm", 1.9),
    counterRate: num(formData, "counterRate", 2.4),
    rpmBasis: String(formData.get("rpmBasis") || "ROUND_TRIP"),
    repositionFactor: num(formData, "repositionFactor", 1),
    driveHoursLimit: num(formData, "driveHoursLimit", 11),
    dutyHoursLimit: num(formData, "dutyHoursLimit", 14),
    avgSpeedMph: num(formData, "avgSpeedMph", 50),
    appointmentDwellHours: num(formData, "appointmentDwellHours", 2),
    declineSendsCounter: formData.get("declineSendsCounter") === "on",
  };
  await prisma.pricingSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  revalAll();
}

export async function addLaneRule(formData: FormData) {
  const originState = String(formData.get("originState") || "").toUpperCase().trim();
  const destState = String(formData.get("destState") || "").toUpperCase().trim();
  if (originState.length !== 2 || destState.length !== 2) return;
  await prisma.laneRule.create({
    data: {
      label: (formData.get("label") as string) || null,
      originState,
      originCity: (formData.get("originCity") as string) || null,
      destState,
      destCity: (formData.get("destCity") as string) || null,
      acceptFloorRpm: num(formData, "acceptFloorRpm", 2.3),
      counterFloorRpm: num(formData, "counterFloorRpm", 1.9),
      counterRate: num(formData, "counterRate", 2.4),
      priority: num(formData, "priority", 0),
    },
  });
  revalAll();
}

export async function deleteLaneRule(formData: FormData) {
  const id = Number(formData.get("laneRuleId"));
  if (!id) return;
  await prisma.laneRule.delete({ where: { id } });
  revalAll();
}

export async function updateDowAdjustments(formData: FormData) {
  for (let day = 0; day < 7; day++) {
    const accept = num(formData, `accept_${day}`);
    const counterFloor = num(formData, `counterFloor_${day}`);
    const counterRate = num(formData, `counterRate_${day}`);
    await prisma.dowAdjustment.upsert({
      where: { settingsId_dayOfWeek: { settingsId: 1, dayOfWeek: day } },
      update: { acceptAdjustmentRpm: accept, counterFloorAdjRpm: counterFloor, counterRateAdjRpm: counterRate },
      create: {
        settingsId: 1,
        dayOfWeek: day,
        acceptAdjustmentRpm: accept,
        counterFloorAdjRpm: counterFloor,
        counterRateAdjRpm: counterRate,
      },
    });
  }
  revalAll();
}

// ── Company profile + notifications ──────────────────────────────────────────
export async function updateCompanyProfile(formData: FormData) {
  const data = {
    legalName: String(formData.get("legalName") || "Quest Transport LLC"),
    dba: (formData.get("dba") as string) || null,
    mcNumber: (formData.get("mcNumber") as string) || null,
    dotNumber: (formData.get("dotNumber") as string) || null,
    phone: (formData.get("phone") as string) || null,
    email: (formData.get("email") as string) || null,
    addressLine1: (formData.get("addressLine1") as string) || null,
    city: (formData.get("city") as string) || null,
    state: (formData.get("state") as string) || null,
    zip: (formData.get("zip") as string) || null,
    insuranceCarrier: (formData.get("insuranceCarrier") as string) || null,
    insurancePolicyNo: (formData.get("insurancePolicyNo") as string) || null,
    cargoCoverage: formData.get("cargoCoverage") ? num(formData, "cargoCoverage") : null,
    liabilityCoverage: formData.get("liabilityCoverage") ? num(formData, "liabilityCoverage") : null,
    safetyRating: (formData.get("safetyRating") as string) || null,
    insuranceExpiresAt: dateOrNull(formData, "insuranceExpiresAt"),
  };
  await prisma.companyProfile.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  revalidatePath("/settings");
  revalidatePath("/about");
}

export async function updateNotificationPrefs(formData: FormData) {
  const data = {
    emailEnabled: formData.get("emailEnabled") === "on",
    smsEnabled: formData.get("smsEnabled") === "on",
    notifyEmail: (formData.get("notifyEmail") as string) || null,
    notifyPhone: (formData.get("notifyPhone") as string) || null,
  };
  await prisma.companyProfile.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  revalidatePath("/settings");
}

// ── Drivers ───────────────────────────────────────────────────────────────────
export async function addDriver(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  if (!name) return;
  const payType = String(formData.get("payType") || "OWNER_OP_80_20");
  const splitInput = formData.get("driverSplitPct");
  const driverSplitPct = splitInput ? num(formData, "driverSplitPct") : defaultSplitForPayType(payType);
  await prisma.driver.create({
    data: {
      name,
      payType,
      driverSplitPct,
      homeCity: (formData.get("homeCity") as string) || null,
      homeState: (formData.get("homeState") as string) || null,
      phone: (formData.get("phone") as string) || null,
      email: (formData.get("email") as string) || null,
      cdlExpiresAt: dateOrNull(formData, "cdlExpiresAt"),
      medCardExpiresAt: dateOrNull(formData, "medCardExpiresAt"),
    },
  });
  revalAll();
}

export async function updateDriver(formData: FormData) {
  const id = Number(formData.get("driverId"));
  if (!id) return;
  const payType = String(formData.get("payType") || "OWNER_OP_80_20");
  await prisma.driver.update({
    where: { id },
    data: {
      name: String(formData.get("name") || "").trim() || undefined,
      payType,
      driverSplitPct: num(formData, "driverSplitPct", defaultSplitForPayType(payType)),
      homeCity: (formData.get("homeCity") as string) || null,
      homeState: (formData.get("homeState") as string) || null,
      phone: (formData.get("phone") as string) || null,
      email: (formData.get("email") as string) || null,
      cdlExpiresAt: dateOrNull(formData, "cdlExpiresAt"),
      medCardExpiresAt: dateOrNull(formData, "medCardExpiresAt"),
      active: formData.get("active") !== "off",
    },
  });
  revalAll();
}

/**
 * "Remove" a driver. If they have ANY work history (loads or settlements), they
 * are ARCHIVED — deactivated and unassigned from their truck, never deleted — so
 * the record of their prior work is preserved (and removed from the active P&L).
 * Only a driver with no history at all (e.g. added by mistake) is hard-deleted.
 */
export async function deleteDriver(formData: FormData) {
  const id = Number(formData.get("driverId"));
  if (!id) return;

  const [loadCount, settlementCount] = await Promise.all([
    prisma.load.count({ where: { driverId: id } }),
    prisma.settlement.count({ where: { driverId: id } }),
  ]);

  // Free their truck either way so it can be reassigned to a replacement driver.
  await prisma.truck.updateMany({ where: { assignedDriverId: id }, data: { assignedDriverId: null } });

  if (loadCount > 0 || settlementCount > 0) {
    await prisma.driver.update({ where: { id }, data: { active: false } }); // archive, keep history
  } else {
    await prisma.driver.delete({ where: { id } });
  }
  revalAll();
}

// ── Trucks ────────────────────────────────────────────────────────────────────
async function clearDriverFromOtherTrucks(driverId: number, exceptTruckId?: number) {
  await prisma.truck.updateMany({
    where: { assignedDriverId: driverId, ...(exceptTruckId ? { id: { not: exceptTruckId } } : {}) },
    data: { assignedDriverId: null },
  });
}

export async function addTruck(formData: FormData) {
  const unitNumber = String(formData.get("unitNumber") || "").trim();
  if (!unitNumber) return;
  if (await prisma.truck.findUnique({ where: { unitNumber } })) return; // unit must be unique
  const assignedDriverId = formData.get("assignedDriverId") ? Number(formData.get("assignedDriverId")) : null;
  if (assignedDriverId) await clearDriverFromOtherTrucks(assignedDriverId);
  await prisma.truck.create({
    data: {
      unitNumber,
      label: (formData.get("label") as string) || `Unit ${unitNumber}`,
      make: (formData.get("make") as string) || null,
      model: (formData.get("model") as string) || null,
      year: formData.get("year") ? num(formData, "year") : null,
      equipmentType: String(formData.get("equipmentType") || "DRY_VAN"),
      homeCity: (formData.get("homeCity") as string) || null,
      homeState: (formData.get("homeState") as string) || null,
      monthlyFinancing: num(formData, "monthlyFinancing"),
      fixedMonthlyCost: num(formData, "fixedMonthlyCost"),
      costPerMile: num(formData, "costPerMile"),
      assignedDriverId,
    },
  });
  revalAll();
}

export async function updateTruck(formData: FormData) {
  const id = Number(formData.get("truckId"));
  if (!id) return;
  const assignedDriverId = formData.get("assignedDriverId") ? Number(formData.get("assignedDriverId")) : null;
  if (assignedDriverId) await clearDriverFromOtherTrucks(assignedDriverId, id);
  await prisma.truck.update({
    where: { id },
    data: {
      label: (formData.get("label") as string) || null,
      make: (formData.get("make") as string) || null,
      model: (formData.get("model") as string) || null,
      year: formData.get("year") ? num(formData, "year") : null,
      equipmentType: String(formData.get("equipmentType") || "DRY_VAN"),
      homeCity: (formData.get("homeCity") as string) || null,
      homeState: (formData.get("homeState") as string) || null,
      monthlyFinancing: num(formData, "monthlyFinancing"),
      fixedMonthlyCost: num(formData, "fixedMonthlyCost"),
      costPerMile: num(formData, "costPerMile"),
      assignedDriverId,
      active: formData.get("active") !== "off",
    },
  });
  revalAll();
}

export async function deleteTruck(formData: FormData) {
  const id = Number(formData.get("truckId"));
  if (!id) return;
  if ((await prisma.load.count({ where: { truckId: id } })) > 0) {
    await prisma.truck.update({ where: { id }, data: { active: false } });
  } else {
    await prisma.truck.delete({ where: { id } });
  }
  revalAll();
}
