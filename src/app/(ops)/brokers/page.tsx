import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { PageHeader, Section, EmptyState } from "@/components/ui";
import { BrokerRatingBadge, AuthorityBadge } from "@/components/badges";
import { SubmitButton } from "@/components/SubmitButton";
import { money, rpm } from "@/lib/format";
import { createBroker } from "./actions";

export const metadata = { title: "Brokers" };
export const dynamic = "force-dynamic";

const COMPLETED = ["DELIVERED", "POD_RECEIVED", "INVOICED", "PAID"];

export default async function BrokersPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string }>;
}) {
  const sort = (await searchParams).sort ?? "rating";

  const brokers = await prisma.broker.findMany({
    include: {
      loads: { where: { status: { in: COMPLETED } } },
      invoices: { where: { status: "PAID" } },
    },
  });

  const ratingOrder: Record<string, number> = { PREFERRED: 0, NEUTRAL: 1, CAUTION: 2 };

  const rows = brokers.map((b) => {
    const revenue = b.loads.reduce((s, l) => s + l.agreedRate, 0);
    const rpmSum = b.loads.reduce((s, l) => s + (l.ratePerMile ?? 0), 0);
    const avgRpm = b.loads.length ? rpmSum / b.loads.length : 0;
    const paid = b.invoices.filter((i) => i.paidAt);
    const avgDaysToPay = paid.length
      ? paid.reduce((s, i) => s + (i.paidAt!.getTime() - i.issueDate.getTime()) / 86400000, 0) / paid.length
      : null;
    return { b, revenue, avgRpm, avgDaysToPay, loads: b.loads.length };
  });

  rows.sort((a, b) => {
    switch (sort) {
      case "rate":
        return b.avgRpm - a.avgRpm;
      case "payspeed":
        return (a.avgDaysToPay ?? 999) - (b.avgDaysToPay ?? 999);
      case "revenue":
        return b.revenue - a.revenue;
      default:
        return ratingOrder[a.b.rating] - ratingOrder[b.b.rating] || b.revenue - a.revenue;
    }
  });

  const sortLink = (key: string, label: string) => (
    <Link
      href={`/brokers?sort=${key}`}
      className={`rounded-full px-3 py-1 text-xs font-medium ${
        sort === key ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Brokers"
        description="Your CRM — rate quality, pay speed, and FMCSA authority at a glance."
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500">Sort:</span>
        {sortLink("rating", "Rating")}
        {sortLink("rate", "Best rates")}
        {sortLink("payspeed", "Fastest pay")}
        {sortLink("revenue", "Most revenue")}
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No brokers yet" description="Brokers are captured automatically when they submit a quote." />
      ) : (
        <div className="space-y-3">
          {rows.map(({ b, revenue, avgRpm, avgDaysToPay, loads }) => (
            <Link
              key={b.id}
              href={`/brokers/${b.id}`}
              className="card block p-4 transition-colors hover:border-brand-300 hover:bg-brand-50/30"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{b.companyName}</span>
                    <BrokerRatingBadge rating={b.rating} />
                    <AuthorityBadge status={b.authorityStatus} />
                    {b.bondOnFile && <span className="badge bg-accept-50 text-accept-700">Bonded</span>}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {b.mcNumber ?? "No MC"} · {b.contactName ?? "—"} · net {b.paymentTermsDays}d
                  </p>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <p className="text-sm font-semibold text-slate-900">{money(revenue)}</p>
                  <p>
                    {loads} loads · {avgRpm ? rpm(avgRpm) : "—"}
                  </p>
                  <p>{avgDaysToPay != null ? `${avgDaysToPay.toFixed(0)}d to pay` : "no pay history"}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Add broker */}
      <div className="mt-6">
        <Section title="Add a broker">
          <details>
            <summary className="cursor-pointer text-sm font-medium text-brand-700">
              <Plus className="mr-1 inline h-4 w-4" /> New broker record
            </summary>
            <form action={createBroker} className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label">Company *</label>
                <input name="companyName" required className="input" />
              </div>
              <div>
                <label className="label">MC number</label>
                <input name="mcNumber" className="input" placeholder="MC-123456" />
              </div>
              <div>
                <label className="label">DOT number</label>
                <input name="dotNumber" className="input" />
              </div>
              <div>
                <label className="label">Contact name</label>
                <input name="contactName" className="input" />
              </div>
              <div>
                <label className="label">Contact email</label>
                <input name="contactEmail" type="email" className="input" />
              </div>
              <div>
                <label className="label">Contact phone</label>
                <input name="contactPhone" className="input" />
              </div>
              <div>
                <label className="label">Payment terms (days)</label>
                <input name="paymentTermsDays" type="number" defaultValue={30} className="input" />
              </div>
              <div className="sm:col-span-2">
                <SubmitButton variant="primary" pendingLabel="Adding…">
                  Add broker
                </SubmitButton>
              </div>
            </form>
          </details>
        </Section>
      </div>
    </>
  );
}
