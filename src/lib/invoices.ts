import { prisma } from "@/lib/db";

// Invoice helpers shared by the load lifecycle and the Invoicing page.

const DAY_MS = 86400000;

/** Aging bucket from an unpaid invoice's due/issue date. */
export function agingBucket(issueDate: Date, paidAt: Date | null): "CURRENT" | "30" | "60" | "90" {
  if (paidAt) return "CURRENT";
  const ageDays = Math.floor((Date.now() - issueDate.getTime()) / DAY_MS);
  if (ageDays <= 30) return "CURRENT";
  if (ageDays <= 60) return "30";
  if (ageDays <= 90) return "60";
  return "90";
}

export function isOverdue(dueDate: Date, paidAt: Date | null): boolean {
  return !paidAt && dueDate.getTime() < Date.now();
}

/**
 * Ensure an invoice exists for a load (auto-generated when the load reaches
 * Delivered/POD). Returns the invoice; never duplicates.
 */
export async function ensureInvoiceForLoad(loadId: number, status: "DRAFT" | "SENT" = "DRAFT") {
  const existing = await prisma.invoice.findUnique({ where: { loadId } });
  if (existing) return existing;

  const load = await prisma.load.findUnique({ where: { id: loadId }, include: { broker: true } });
  if (!load) return null;

  const termsDays = load.broker?.paymentTermsDays ?? 30;
  const issueDate = new Date();
  const dueDate = new Date(Date.now() + termsDays * DAY_MS);

  return prisma.invoice.create({
    data: {
      invoiceNumber: `INV-${load.loadNumber}`,
      loadId: load.id,
      brokerId: load.brokerId,
      amount: load.agreedRate,
      issueDate,
      dueDate,
      status,
    },
  });
}
