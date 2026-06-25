"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { notify } from "@/lib/notifications";
import { ensureInvoiceForLoad } from "@/lib/invoices";
import { loadRatePerMile } from "@/lib/loads";
import { roundTripMiles } from "@/lib/mileage";
import { getPricingSettings } from "@/lib/pricing";

// Load lifecycle: ASSIGNED → IN_TRANSIT → DELIVERED → POD_RECEIVED → INVOICED → PAID.
// Each transition runs its side effects (free the truck, auto-create the invoice,
// mark it sent/paid). The owner drives every transition explicitly.

const VALID = new Set([
  "ASSIGNED",
  "IN_TRANSIT",
  "DELIVERED",
  "POD_RECEIVED",
  "INVOICED",
  "PAID",
  "CANCELLED",
]);

async function freeTruck(truckId: number | null) {
  if (truckId == null) return;
  await prisma.truck.update({ where: { id: truckId }, data: { status: "AVAILABLE" } });
}

export async function advanceLoadStatus(formData: FormData) {
  const loadId = Number(formData.get("loadId"));
  const target = String(formData.get("target"));
  if (!loadId || !VALID.has(target)) return;

  const load = await prisma.load.findUnique({ where: { id: loadId } });
  if (!load) return;

  const data: Record<string, unknown> = { status: target };

  switch (target) {
    case "IN_TRANSIT":
      if (load.truckId) await prisma.truck.update({ where: { id: load.truckId }, data: { status: "ON_LOAD" } });
      break;
    case "DELIVERED":
      data.deliveredAt = load.deliveredAt ?? new Date();
      await freeTruck(load.truckId); // physically back; capacity freed
      break;
    case "POD_RECEIVED":
      data.deliveredAt = load.deliveredAt ?? new Date();
      data.podReceivedAt = new Date();
      await freeTruck(load.truckId);
      // Auto-generate the broker invoice (draft) on POD received.
      await ensureInvoiceForLoad(loadId, "DRAFT");
      await notify({
        subject: "Load ready to invoice",
        body: `${load.loadNumber} — POD received. Draft invoice created.`,
        relatedType: "LOAD",
        relatedId: loadId,
      });
      break;
    case "INVOICED": {
      const inv = await ensureInvoiceForLoad(loadId, "SENT");
      if (inv && inv.status === "DRAFT") {
        await prisma.invoice.update({ where: { id: inv.id }, data: { status: "SENT", issueDate: new Date() } });
      }
      await notify({
        subject: "Invoice sent",
        body: `Invoice INV-${load.loadNumber} sent to broker for $${load.agreedRate.toFixed(0)}.`,
        relatedType: "LOAD",
        relatedId: loadId,
      });
      break;
    }
    case "PAID": {
      const inv = await prisma.invoice.findUnique({ where: { loadId } });
      if (inv) await prisma.invoice.update({ where: { id: inv.id }, data: { status: "PAID", paidAt: new Date() } });
      break;
    }
    case "CANCELLED":
      await freeTruck(load.truckId);
      break;
  }

  await prisma.load.update({ where: { id: loadId }, data });
  revalidatePath(`/loads/${loadId}`);
  revalidatePath("/loads");
  revalidatePath("/dashboard");
  revalidatePath("/invoicing");
}

export async function cancelLoad(formData: FormData) {
  const loadId = Number(formData.get("loadId"));
  if (!loadId) return;
  const load = await prisma.load.findUnique({ where: { id: loadId } });
  if (!load) return;
  await freeTruck(load.truckId);
  await prisma.load.update({ where: { id: loadId }, data: { status: "CANCELLED" } });
  revalidatePath(`/loads/${loadId}`);
  revalidatePath("/loads");
  revalidatePath("/dashboard");
}

/** Edit agreed rate / miles / notes; recomputes rate-per-mile. */
export async function updateLoad(formData: FormData) {
  const loadId = Number(formData.get("loadId"));
  if (!loadId) return;
  const agreedRate = Number(formData.get("agreedRate"));
  const loadedMiles = Number(formData.get("loadedMiles"));
  const notes = (formData.get("notes") as string) || null;
  const settings = await getPricingSettings();

  const tripMiles = loadedMiles > 0 ? Math.round(roundTripMiles(loadedMiles, settings.repositionFactor)) : null;
  const ratePerMile =
    agreedRate > 0 ? loadRatePerMile(settings.rpmBasis, agreedRate, loadedMiles || null, tripMiles) : null;

  await prisma.load.update({
    where: { id: loadId },
    data: {
      ...(agreedRate > 0 ? { agreedRate } : {}),
      ...(loadedMiles > 0 ? { loadedMiles, tripMiles, ratePerMile } : {}),
      notes,
    },
  });
  revalidatePath(`/loads/${loadId}`);
  revalidatePath("/loads");
}

/** Reassign a load to a different truck (and its driver). */
export async function reassignLoad(formData: FormData) {
  const loadId = Number(formData.get("loadId"));
  const truckId = Number(formData.get("truckId"));
  if (!loadId || !truckId) return;
  const [load, truck] = await Promise.all([
    prisma.load.findUnique({ where: { id: loadId } }),
    prisma.truck.findUnique({ where: { id: truckId } }),
  ]);
  if (!load || !truck) return;

  // Free the previous truck if the load is still active.
  if (load.truckId && load.truckId !== truckId && ["ASSIGNED", "IN_TRANSIT"].includes(load.status)) {
    await freeTruck(load.truckId);
  }
  await prisma.load.update({
    where: { id: loadId },
    data: { truckId, driverId: truck.assignedDriverId },
  });
  if (["ASSIGNED", "IN_TRANSIT"].includes(load.status)) {
    await prisma.truck.update({ where: { id: truckId }, data: { status: "ON_LOAD" } });
  }
  revalidatePath(`/loads/${loadId}`);
  revalidatePath("/loads");
}
