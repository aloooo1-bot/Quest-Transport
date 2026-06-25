"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { computeQuoteFields } from "@/lib/quotes";
import { getPricingSettings } from "@/lib/pricing";
import { nextLoadNumber, loadRatePerMile } from "@/lib/loads";
import { notify } from "@/lib/notifications";

// All quote triage actions. The owner confirms every one of these — nothing is
// ever auto-booked or auto-declined.

/**
 * Accept a quote → convert it to a live load (lifecycle starts at ASSIGNED).
 * Requires a chosen truck; the caller only offers HOS-feasible, available trucks.
 */
export async function acceptQuote(formData: FormData) {
  const quoteId = Number(formData.get("quoteId"));
  const truckId = Number(formData.get("truckId"));
  if (!quoteId || !truckId) return;

  const quote = await prisma.quote.findUnique({ where: { id: quoteId } });
  if (!quote || quote.status !== "NEW") return;

  const truck = await prisma.truck.findUnique({ where: { id: truckId } });
  if (!truck) return;

  // Re-check the truck is genuinely free at confirm time (no double-booking).
  const busy = await prisma.load.findFirst({
    where: { truckId, status: { in: ["ASSIGNED", "IN_TRANSIT"] } },
  });
  if (busy) {
    await notify({
      subject: "Could not accept load",
      body: `Unit ${truck.unitNumber} was already on a load — pick another truck.`,
      relatedType: "QUOTE",
      relatedId: quoteId,
    });
    return;
  }

  const settings = await getPricingSettings();
  const loadNumber = await nextLoadNumber();
  const ratePerMile = loadRatePerMile(
    settings.rpmBasis,
    quote.offeredRate,
    quote.loadedMiles,
    quote.tripMiles,
  );

  const load = await prisma.load.create({
    data: {
      loadNumber,
      quoteId: quote.id,
      brokerId: quote.brokerId,
      driverId: truck.assignedDriverId,
      truckId: truck.id,
      originCity: quote.originCity,
      originState: quote.originState,
      originZip: quote.originZip,
      destCity: quote.destCity,
      destState: quote.destState,
      destZip: quote.destZip,
      equipmentType: quote.equipmentType,
      weightLbs: quote.weightLbs,
      commodity: quote.commodity,
      loadedMiles: quote.loadedMiles,
      tripMiles: quote.tripMiles,
      agreedRate: quote.offeredRate,
      ratePerMile,
      pickupStart: quote.pickupStart,
      pickupEnd: quote.pickupEnd,
      deliveryStart: quote.deliveryStart,
      deliveryEnd: quote.deliveryEnd,
      status: "ASSIGNED",
    },
  });

  await prisma.quote.update({
    where: { id: quote.id },
    data: { status: "ACCEPTED", respondedAt: new Date() },
  });
  await prisma.truck.update({ where: { id: truck.id }, data: { status: "ON_LOAD" } });

  await notify({
    subject: "Load booked",
    body: `${load.loadNumber} assigned to Unit ${truck.unitNumber} — ${quote.originCity}, ${quote.originState} → ${quote.destCity}, ${quote.destState} at $${quote.offeredRate.toFixed(
      0,
    )}.`,
    relatedType: "LOAD",
    relatedId: load.id,
  });

  revalidatePath("/dashboard");
  revalidatePath("/loads");
}

/** Send a counter offer at an (editable) rate. */
export async function counterQuote(formData: FormData) {
  const quoteId = Number(formData.get("quoteId"));
  const counterRate = Number(formData.get("counterRate"));
  if (!quoteId || !(counterRate > 0)) return;

  const quote = await prisma.quote.findUnique({ where: { id: quoteId } });
  if (!quote || quote.status !== "NEW") return;

  await prisma.quote.update({
    where: { id: quoteId },
    data: { status: "COUNTERED", counterRateSent: counterRate, respondedAt: new Date() },
  });

  await notify({
    subject: "Counter sent",
    email: quote.brokerEmail,
    body: `Countered ${quote.brokerCompany ?? "broker"} at $${counterRate.toFixed(0)} for ${quote.originCity}, ${quote.originState} → ${quote.destCity}, ${quote.destState}.`,
    relatedType: "QUOTE",
    relatedId: quoteId,
  });

  revalidatePath("/dashboard");
}

/** Decline a quote. */
export async function declineQuote(formData: FormData) {
  const quoteId = Number(formData.get("quoteId"));
  if (!quoteId) return;
  const quote = await prisma.quote.findUnique({ where: { id: quoteId } });
  if (!quote || quote.status !== "NEW") return;

  await prisma.quote.update({
    where: { id: quoteId },
    data: { status: "DECLINED", respondedAt: new Date() },
  });
  revalidatePath("/dashboard");
}

/** Manual mileage fallback: set loaded miles and re-evaluate the quote. */
export async function setQuoteMileage(formData: FormData) {
  const quoteId = Number(formData.get("quoteId"));
  const loadedMiles = Number(formData.get("loadedMiles"));
  if (!quoteId || !(loadedMiles > 0)) return;

  const quote = await prisma.quote.findUnique({ where: { id: quoteId } });
  if (!quote) return;

  const computed = await computeQuoteFields({
    originCity: quote.originCity,
    originState: quote.originState,
    destCity: quote.destCity,
    destState: quote.destState,
    offeredRate: quote.offeredRate,
    loadedMilesInput: loadedMiles,
    pickupDate: quote.pickupStart,
  });

  await prisma.quote.update({
    where: { id: quoteId },
    data: {
      loadedMiles: computed.loadedMiles,
      tripMiles: computed.tripMiles,
      mileageSource: computed.mileageSource,
      evaluation: computed.evaluation,
      offeredRpm: computed.offeredRpm,
      recommendedCounterRate: computed.recommendedCounterRate,
      evaluationReason: computed.evaluationReason,
    },
  });
  revalidatePath("/dashboard");
}

/** Toggle a truck out-of-service / available from the capacity panel. */
export async function setTruckStatus(formData: FormData) {
  const truckId = Number(formData.get("truckId"));
  const status = String(formData.get("status"));
  if (!truckId || !["AVAILABLE", "OUT_OF_SERVICE"].includes(status)) return;
  await prisma.truck.update({ where: { id: truckId }, data: { status } });
  revalidatePath("/dashboard");
}
