"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { notify } from "@/lib/notifications";

export async function markInvoiceSent(formData: FormData) {
  const id = Number(formData.get("invoiceId"));
  if (!id) return;
  const inv = await prisma.invoice.update({
    where: { id },
    data: { status: "SENT", issueDate: new Date() },
  });
  // Advance the load to INVOICED if it's earlier in the lifecycle.
  const load = await prisma.load.findUnique({ where: { id: inv.loadId } });
  if (load && ["DELIVERED", "POD_RECEIVED"].includes(load.status)) {
    await prisma.load.update({ where: { id: load.id }, data: { status: "INVOICED" } });
  }
  revalidatePath("/invoicing");
  revalidatePath("/loads");
}

export async function markInvoicePaid(formData: FormData) {
  const id = Number(formData.get("invoiceId"));
  if (!id) return;
  const existing = await prisma.invoice.findUnique({ where: { id } });
  if (!existing) return;
  const inv = await prisma.invoice.update({
    where: { id },
    data: { status: "PAID", paidAt: new Date(), amountPaid: existing.amount, writtenOffAt: null, writeOffReason: null },
  });
  // Mark the underlying load paid too.
  await prisma.load.update({ where: { id: inv.loadId }, data: { status: "PAID" } });
  await notify({
    subject: "Invoice paid",
    body: `${inv.invoiceNumber} marked paid — $${inv.amount.toFixed(0)}.`,
    relatedType: "INVOICE",
    relatedId: inv.id,
  });
  revalidatePath("/invoicing");
  revalidatePath("/loads");
  revalidatePath("/reports");
}

/**
 * Settle an uncollectible invoice (e.g. broker bankruptcy). Records any amount
 * actually recovered (bond/insurance payout) and writes off the remainder as bad
 * debt, closing the invoice so it leaves Outstanding/Overdue.
 */
export async function writeOffInvoice(formData: FormData) {
  const id = Number(formData.get("invoiceId"));
  if (!id) return;
  const inv = await prisma.invoice.findUnique({ where: { id } });
  if (!inv) return;

  const recovered = Math.max(0, Math.min(inv.amount, Number(formData.get("amountRecovered")) || 0));
  const reason = (formData.get("reason") as string)?.trim() || "Uncollectible";
  const badDebt = inv.amount - recovered;

  await prisma.invoice.update({
    where: { id },
    data: {
      status: "WRITTEN_OFF",
      amountPaid: recovered,
      writtenOffAt: new Date(),
      writeOffReason: reason,
    },
  });

  await notify({
    subject: "Invoice written off",
    body: `${inv.invoiceNumber} ($${inv.amount.toFixed(0)}) closed as uncollectible — recovered $${recovered.toFixed(
      0,
    )}, wrote off $${badDebt.toFixed(0)} (${reason}).`,
    relatedType: "INVOICE",
    relatedId: inv.id,
  });

  revalidatePath("/invoicing");
  revalidatePath("/reports");
}

/** Reopen a written-off invoice back to Sent (e.g. if a payment comes through). */
export async function reopenInvoice(formData: FormData) {
  const id = Number(formData.get("invoiceId"));
  if (!id) return;
  await prisma.invoice.update({
    where: { id },
    data: { status: "SENT", amountPaid: 0, writtenOffAt: null, writeOffReason: null },
  });
  revalidatePath("/invoicing");
}

export async function updateFactoring(formData: FormData) {
  const id = Number(formData.get("invoiceId"));
  if (!id) return;
  const factored = formData.get("factored") === "on";
  const factoringCompany = (formData.get("factoringCompany") as string) || null;
  const advance = Number(formData.get("factoringAdvancePct"));
  await prisma.invoice.update({
    where: { id },
    data: {
      factored,
      factoringCompany: factored ? factoringCompany : null,
      factoringAdvancePct: factored && advance > 0 ? advance : null,
    },
  });
  revalidatePath("/invoicing");
}
