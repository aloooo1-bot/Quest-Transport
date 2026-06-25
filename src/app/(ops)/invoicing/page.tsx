import Link from "next/link";
import { prisma } from "@/lib/db";
import { PageHeader, Stat, Section, EmptyState } from "@/components/ui";
import { InvoiceStatusBadge, Badge } from "@/components/badges";
import { SubmitButton } from "@/components/SubmitButton";
import { money, shortDate, lane } from "@/lib/format";
import { agingBucket, isOverdue } from "@/lib/invoices";
import { markInvoiceSent, markInvoicePaid, updateFactoring, writeOffInvoice, reopenInvoice } from "./actions";

export const metadata = { title: "Invoicing" };
export const dynamic = "force-dynamic";

// "unpaid" = outstanding but not yet due; "outstanding" = all unpaid (= unpaid + overdue).
const STATUS_FILTERS: [string, string][] = [
  ["all", "All"],
  ["unpaid", "Unpaid"],
  ["overdue", "Overdue"],
  ["outstanding", "Outstanding"],
  ["paid", "Paid"],
  ["sent", "Sent"],
  ["draft", "Draft"],
  ["writtenoff", "Written off"],
];
const BUCKET_LABEL: Record<string, string> = { CURRENT: "Current", "30": "31–60 days", "60": "61–90 days", "90": "90+ days" };

export default async function InvoicingPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; bucket?: string }>;
}) {
  const sp = await searchParams;
  const status = STATUS_FILTERS.some(([k]) => k === sp.status) ? (sp.status as string) : "all";
  const bucket = ["CURRENT", "30", "60", "90"].includes(sp.bucket ?? "") ? (sp.bucket as string) : "all";

  const invoices = await prisma.invoice.findMany({
    include: { load: true, broker: true },
    orderBy: { issueDate: "desc" },
  });

  // ── Overview (always over the full dataset) ─────────────────────────────────
  const buckets = { CURRENT: 0, "30": 0, "60": 0, "90": 0 };
  let outstanding = 0;
  let overdueAmt = 0;
  let badDebt = 0;
  let recovered = 0;
  let writtenOffCount = 0;
  const owedByBroker = new Map<string, number>();
  for (const inv of invoices) {
    if (inv.status === "WRITTEN_OFF") {
      writtenOffCount += 1;
      recovered += inv.amountPaid;
      badDebt += inv.amount - inv.amountPaid;
      continue;
    }
    if (inv.status === "PAID") continue;
    outstanding += inv.amount;
    buckets[agingBucket(inv.issueDate, inv.paidAt)] += inv.amount;
    if (isOverdue(inv.dueDate, inv.paidAt)) overdueAmt += inv.amount;
    const name = inv.broker?.companyName ?? "Unknown";
    owedByBroker.set(name, (owedByBroker.get(name) ?? 0) + inv.amount);
  }

  // ── Apply filters to the list ───────────────────────────────────────────────
  const filtered = invoices.filter((inv) => {
    const resolved = inv.status === "PAID" || inv.status === "WRITTEN_OFF";
    const unpaid = !resolved;
    const overdue = unpaid && isOverdue(inv.dueDate, inv.paidAt);
    if (status === "outstanding" && !unpaid) return false;
    if (status === "unpaid" && !(unpaid && !overdue)) return false; // not yet due
    if (status === "overdue" && !overdue) return false;
    if (status === "writtenoff" && inv.status !== "WRITTEN_OFF") return false;
    if (status === "paid" && inv.status !== "PAID") return false;
    if (status === "sent" && inv.status !== "SENT") return false;
    if (status === "draft" && inv.status !== "DRAFT") return false;
    if (bucket !== "all") {
      if (resolved) return false; // aging buckets are about outstanding
      if (agingBucket(inv.issueDate, inv.paidAt) !== bucket) return false;
    }
    return true;
  });
  const filteredTotal = filtered.reduce((s, i) => s + i.amount, 0);

  const anyFilter = status !== "all" || bucket !== "all";
  const buildHref = (next: { status?: string; bucket?: string }) => {
    const s = next.status ?? status;
    const b = next.bucket ?? bucket;
    const params = new URLSearchParams();
    if (s !== "all") params.set("status", s);
    if (b !== "all") params.set("bucket", b);
    const qs = params.toString();
    return qs ? `/invoicing?${qs}` : "/invoicing";
  };
  const pill = (active: boolean) =>
    `rounded-full px-3 py-1 text-xs font-medium ${active ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`;

  const activeDesc = [
    status !== "all" ? STATUS_FILTERS.find(([k]) => k === status)?.[1] : null,
    bucket !== "all" ? BUCKET_LABEL[bucket] : null,
  ].filter(Boolean);

  return (
    <>
      <PageHeader title="Invoicing & Payments" description="Auto-generated broker invoices, aging, and factoring." />

      {/* Receivables headline — Unpaid (not due) + Overdue = Total Outstanding. Tap to filter. */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link href={buildHref({ status: "unpaid", bucket: "all" })} className="block">
          <Stat label="Unpaid" value={money(outstanding - overdueAmt)} sub="not yet due (within terms)" />
        </Link>
        <Link href={buildHref({ status: "overdue", bucket: "all" })} className="block">
          <Stat label="Overdue" value={money(overdueAmt)} tone={overdueAmt > 0 ? "red" : "default"} sub="past due date" />
        </Link>
        <Link href={buildHref({ status: "outstanding", bucket: "all" })} className="block">
          <Stat label="Total Outstanding" value={money(outstanding)} tone="amber" sub="unpaid + overdue" />
        </Link>
      </div>

      {writtenOffCount > 0 && (
        <Link
          href={buildHref({ status: "writtenoff", bucket: "all" })}
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm hover:border-slate-300"
        >
          <span className="text-slate-600">
            <span className="font-semibold text-decline-600">{money(badDebt)} written off</span> as bad debt
            {recovered > 0 && <> · {money(recovered)} recovered</>} · {writtenOffCount} invoice
            {writtenOffCount === 1 ? "" : "s"}
          </span>
          <span className="text-xs font-medium text-brand-700">View →</span>
        </Link>
      )}

      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Section title="Aging buckets" description="Tap a bucket to filter the invoices below.">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <AgingCard label="Current" amount={buckets.CURRENT} tone="green" href={buildHref({ bucket: bucket === "CURRENT" ? "all" : "CURRENT" })} active={bucket === "CURRENT"} />
              <AgingCard label="31–60" amount={buckets["30"]} tone="amber" href={buildHref({ bucket: bucket === "30" ? "all" : "30" })} active={bucket === "30"} />
              <AgingCard label="61–90" amount={buckets["60"]} tone="amber" href={buildHref({ bucket: bucket === "60" ? "all" : "60" })} active={bucket === "60"} />
              <AgingCard label="90+" amount={buckets["90"]} tone="red" href={buildHref({ bucket: bucket === "90" ? "all" : "90" })} active={bucket === "90"} />
            </div>
          </Section>
        </div>
        <Section title="Who owes what">
          {owedByBroker.size === 0 ? (
            <p className="text-sm text-slate-400">Nothing outstanding.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {[...owedByBroker.entries()]
                .sort((a, b) => b[1] - a[1])
                .map(([name, amt]) => (
                  <li key={name} className="flex justify-between py-1.5">
                    <span className="text-slate-700">{name}</span>
                    <span className="font-semibold text-slate-900">{money(amt)}</span>
                  </li>
                ))}
            </ul>
          )}
        </Section>
      </div>

      {/* Status filter bar */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500">Status:</span>
        {STATUS_FILTERS.map(([key, label]) => (
          <Link key={key} href={buildHref({ status: key })} className={pill(status === key)}>
            {label}
          </Link>
        ))}
        {anyFilter && (
          <Link href="/invoicing" className="ml-1 text-xs font-medium text-brand-700 hover:underline">
            Clear filters
          </Link>
        )}
      </div>

      <Section
        title={`Invoices (${filtered.length}${anyFilter ? ` of ${invoices.length}` : ""}) · ${money(filteredTotal)}`}
        description={activeDesc.length ? `Filtered: ${activeDesc.join(" · ")}` : undefined}
      >
        {filtered.length === 0 ? (
          <EmptyState
            title={anyFilter ? "No invoices match these filters" : "No invoices yet"}
            description={anyFilter ? "Try a different filter, or clear them." : "Invoices are auto-created when a load is marked POD Received."}
            action={anyFilter ? <Link href="/invoicing" className="btn-secondary">Clear filters</Link> : undefined}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((inv) => {
              const writtenOff = inv.status === "WRITTEN_OFF";
              const open = inv.status !== "PAID" && !writtenOff;
              const overdue = open && isOverdue(inv.dueDate, inv.paidAt);
              const b = agingBucket(inv.issueDate, inv.paidAt);
              return (
                <div key={inv.id} id={`inv-${inv.id}`} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Link href={`/loads/${inv.loadId}`} className="font-semibold text-brand-700 hover:underline">
                          {inv.invoiceNumber}
                        </Link>
                        {overdue ? <Badge tone="red">Overdue</Badge> : <InvoiceStatusBadge status={inv.status} />}
                        {inv.factored && <Badge tone="purple">Factored</Badge>}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {inv.broker?.companyName ?? "—"} ·{" "}
                        {inv.load && lane(inv.load.originCity, inv.load.originState, inv.load.destCity, inv.load.destState)}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Issued {shortDate(inv.issueDate)} · Due {shortDate(inv.dueDate)}
                        {open && b !== "CURRENT" && ` · ${b}+ days`}
                        {inv.paidAt && ` · Paid ${shortDate(inv.paidAt)}`}
                        {writtenOff && inv.writtenOffAt && ` · Written off ${shortDate(inv.writtenOffAt)}`}
                        {writtenOff && inv.writeOffReason && ` · ${inv.writeOffReason}`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`text-lg font-bold ${writtenOff ? "text-slate-400 line-through" : "text-slate-900"}`}>
                        {money(inv.amount)}
                      </p>
                      {writtenOff && (
                        <p className="text-xs text-slate-500">
                          {money(inv.amountPaid)} recovered ·{" "}
                          <span className="font-medium text-decline-600">{money(inv.amount - inv.amountPaid)} bad debt</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {inv.status === "DRAFT" && (
                      <form action={markInvoiceSent}>
                        <input type="hidden" name="invoiceId" value={inv.id} />
                        <SubmitButton variant="primary" className="py-1.5" pendingLabel="…">
                          Mark sent
                        </SubmitButton>
                      </form>
                    )}
                    {open && (
                      <form action={markInvoicePaid}>
                        <input type="hidden" name="invoiceId" value={inv.id} />
                        <SubmitButton variant="accept" className="py-1.5" pendingLabel="…">
                          Mark paid
                        </SubmitButton>
                      </form>
                    )}

                    {open && (
                      <details>
                        <summary className="cursor-pointer text-xs font-medium text-decline-600">Write off</summary>
                        <form action={writeOffInvoice} className="mt-2 flex flex-wrap items-end gap-2 rounded-lg bg-decline-50 p-2">
                          <input type="hidden" name="invoiceId" value={inv.id} />
                          <div>
                            <label className="block text-xs text-slate-600">Amount recovered ($)</label>
                            <input name="amountRecovered" type="number" step="1" min="0" max={inv.amount} defaultValue={0} className="input w-28 py-1" />
                          </div>
                          <input name="reason" defaultValue="Broker bankruptcy — uncollectible" placeholder="Reason" className="input w-56 py-1" />
                          <SubmitButton variant="decline" className="py-1" pendingLabel="…">
                            Write off
                          </SubmitButton>
                        </form>
                      </details>
                    )}

                    {writtenOff && (
                      <form action={reopenInvoice}>
                        <input type="hidden" name="invoiceId" value={inv.id} />
                        <SubmitButton variant="secondary" className="py-1.5" pendingLabel="…">
                          Reopen
                        </SubmitButton>
                      </form>
                    )}

                    {!writtenOff && (
                      <details className="ml-auto">
                        <summary className="cursor-pointer text-xs font-medium text-brand-700">Factoring</summary>
                        <form action={updateFactoring} className="mt-2 flex flex-wrap items-end gap-2 rounded-lg bg-slate-50 p-2">
                          <input type="hidden" name="invoiceId" value={inv.id} />
                          <label className="flex items-center gap-1 text-xs text-slate-600">
                            <input type="checkbox" name="factored" defaultChecked={inv.factored} /> Factored
                          </label>
                          <input name="factoringCompany" defaultValue={inv.factoringCompany ?? ""} placeholder="Factoring company" className="input w-40 py-1" />
                          <input name="factoringAdvancePct" type="number" step="1" defaultValue={inv.factoringAdvancePct ?? ""} placeholder="Advance %" className="input w-24 py-1" />
                          <SubmitButton variant="secondary" className="py-1" pendingLabel="…">
                            Save
                          </SubmitButton>
                        </form>
                      </details>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Section>
    </>
  );
}

function AgingCard({
  label,
  amount,
  tone,
  href,
  active,
}: {
  label: string;
  amount: number;
  tone: "green" | "amber" | "red";
  href: string;
  active: boolean;
}) {
  const toneClass = {
    green: "border-accept-500/30 bg-accept-50 text-accept-700",
    amber: "border-counter-500/30 bg-counter-50 text-counter-700",
    red: "border-decline-500/30 bg-decline-50 text-decline-700",
  }[tone];
  return (
    <Link
      href={href}
      className={`block rounded-lg border p-3 transition ${toneClass} ${active ? "ring-2 ring-brand-500 ring-offset-1" : "hover:brightness-95"}`}
    >
      <p className="text-xs font-medium uppercase tracking-wide opacity-80">{label}</p>
      <p className="mt-1 text-lg font-bold">{money(amount)}</p>
    </Link>
  );
}
