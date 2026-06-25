"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { checkBrokerAuthority } from "@/lib/fmcsa";

export async function createBroker(formData: FormData) {
  const companyName = String(formData.get("companyName") || "").trim();
  if (!companyName) return;
  await prisma.broker.create({
    data: {
      companyName,
      mcNumber: (formData.get("mcNumber") as string) || null,
      dotNumber: (formData.get("dotNumber") as string) || null,
      contactName: (formData.get("contactName") as string) || null,
      contactEmail: (formData.get("contactEmail") as string) || null,
      contactPhone: (formData.get("contactPhone") as string) || null,
      paymentTermsDays: Number(formData.get("paymentTermsDays")) || 30,
    },
  });
  revalidatePath("/brokers");
}

export async function updateBroker(formData: FormData) {
  const id = Number(formData.get("brokerId"));
  if (!id) return;
  await prisma.broker.update({
    where: { id },
    data: {
      companyName: String(formData.get("companyName") || "").trim() || undefined,
      mcNumber: (formData.get("mcNumber") as string) || null,
      dotNumber: (formData.get("dotNumber") as string) || null,
      contactName: (formData.get("contactName") as string) || null,
      contactEmail: (formData.get("contactEmail") as string) || null,
      contactPhone: (formData.get("contactPhone") as string) || null,
      paymentTermsDays: Number(formData.get("paymentTermsDays")) || 30,
      rating: String(formData.get("rating") || "NEUTRAL"),
      notes: (formData.get("notes") as string) || null,
    },
  });
  revalidatePath(`/brokers/${id}`);
  revalidatePath("/brokers");
}

export async function setBrokerRating(formData: FormData) {
  const id = Number(formData.get("brokerId"));
  const rating = String(formData.get("rating"));
  if (!id || !["PREFERRED", "NEUTRAL", "CAUTION"].includes(rating)) return;
  await prisma.broker.update({ where: { id }, data: { rating } });
  revalidatePath("/brokers");
  revalidatePath(`/brokers/${id}`);
}

/** Run an FMCSA authority + bond check and store the snapshot on the broker. */
export async function runAuthorityCheck(formData: FormData) {
  const id = Number(formData.get("brokerId"));
  if (!id) return;
  const broker = await prisma.broker.findUnique({ where: { id } });
  if (!broker) return;

  const result = await checkBrokerAuthority({ mc: broker.mcNumber, dot: broker.dotNumber });
  await prisma.broker.update({
    where: { id },
    data: {
      authorityStatus: result.status,
      bondOnFile: result.bondOnFile,
      authorityCheckedAt: new Date(),
      authorityRaw: JSON.stringify({ message: result.message, checkedVia: result.checkedVia, raw: result.raw ?? null }),
      // Backfill legal name if the broker record is sparse.
      ...(result.legalName && !broker.contactName ? {} : {}),
    },
  });
  revalidatePath(`/brokers/${id}`);
  revalidatePath("/brokers");
}

export async function deleteBroker(formData: FormData) {
  const id = Number(formData.get("brokerId"));
  if (!id) return;
  const loadCount = await prisma.load.count({ where: { brokerId: id } });
  if (loadCount > 0) return; // keep brokers with history
  await prisma.quote.updateMany({ where: { brokerId: id }, data: { brokerId: null } });
  await prisma.broker.delete({ where: { id } });
  revalidatePath("/brokers");
}
