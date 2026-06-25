"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";

export async function addComplianceDoc(formData: FormData) {
  const docType = String(formData.get("docType") || "OTHER");
  const label = (formData.get("label") as string) || null;
  const expiresAt = new Date(String(formData.get("expiresAt")));
  const reminderDays = Number(formData.get("reminderDays")) || 30;
  const entityType = String(formData.get("entityType") || "COMPANY");
  if (Number.isNaN(expiresAt.getTime())) return;
  await prisma.complianceDoc.create({
    data: { docType, label, expiresAt, reminderDays, entityType },
  });
  revalidatePath("/compliance");
}

export async function deleteComplianceDoc(formData: FormData) {
  const id = Number(formData.get("docId"));
  if (!id) return;
  await prisma.complianceDoc.delete({ where: { id } });
  revalidatePath("/compliance");
}

export async function addMaintenance(formData: FormData) {
  const truckId = Number(formData.get("truckId"));
  const type = String(formData.get("type") || "PM");
  const description = String(formData.get("description") || "").trim();
  const serviceDate = new Date(String(formData.get("serviceDate")));
  const cost = Number(formData.get("cost")) || 0;
  const odometer = formData.get("odometer") ? Number(formData.get("odometer")) : null;
  const nextDueDate = formData.get("nextDueDate") ? new Date(String(formData.get("nextDueDate"))) : null;
  if (!truckId || !description || Number.isNaN(serviceDate.getTime())) return;
  await prisma.maintenanceRecord.create({
    data: { truckId, type, description, serviceDate, cost, odometer, nextDueDate },
  });
  revalidatePath("/compliance");
}

export async function deleteMaintenance(formData: FormData) {
  const id = Number(formData.get("recordId"));
  if (!id) return;
  await prisma.maintenanceRecord.delete({ where: { id } });
  revalidatePath("/compliance");
}
