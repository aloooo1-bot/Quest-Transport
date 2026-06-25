import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Phone, Mail } from "lucide-react";
import { prisma } from "@/lib/db";
import { PageHeader, Stat, Section, EmptyState } from "@/components/ui";
import { Badge, LoadStatusBadge } from "@/components/badges";
import { money, rpm, miles as fmtMiles, shortDate, lane } from "@/lib/format";
import { calcPay } from "@/lib/pay";
import { PAY_TYPES } from "@/lib/constants";

export const dynamic = "force-dynamic";

const COMPLETED = ["DELIVERED", "POD_RECEIVED", "INVOICED", "PAID"];

// Driver work-history record. Works for active and former (archived) drivers, so
// a driver who left still has a permanent, viewable record of their prior work.
export default async function DriverHistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const driver = await prisma.driver.findUnique({
    where: { id: Number(id) },
    include: {
      loads: { include: { broker: true, truck: true }, orderBy: { createdAt: "desc" } },
      settlements: { orderBy: { periodStart: "desc" } },
      truck: true,
    },
  });
  if (!driver) notFound();

  const completed = driver.loads.filter((l) => COMPLETED.includes(l.status));
  const revenue = completed.reduce((s, l) => s + l.agreedRate, 0);
  const totalMiles = completed.reduce((s, l) => s + (l.tripMiles ?? 0), 0);
  const totalEarned = completed.reduce((s, l) => s + calcPay(l.agreedRate, driver.driverSplitPct).driverPay, 0);
  const settledPaid = driver.settlements
    .filter((s) => s.status === "PAID")
    .reduce((s, x) => s + x.totalDriverPay, 0);

  return (
    <>
      <Link href="/settings?tab=fleet" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="h-4 w-4" /> Fleet settings
      </Link>

      <PageHeader
        title={driver.name}
        description={`${PAY_TYPES[driver.payType as keyof typeof PAY_TYPES]?.label ?? driver.payType}${
          driver.truck ? ` · Unit ${driver.truck.unitNumber}` : ""
        }`}
        actions={driver.active ? <Badge tone="green">Active</Badge> : <Badge tone="slate">Former driver</Badge>}
      />

      {!driver.active && (
        <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          This driver has been archived (left or removed). Their work history below is preserved and
          is excluded from the active P&amp;L.
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-500">
        {(driver.homeCity || driver.homeState) && (
          <span className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4" /> {[driver.homeCity, driver.homeState].filter(Boolean).join(", ")}
          </span>
        )}
        {driver.phone && (
          <span className="flex items-center gap-1.5">
            <Phone className="h-4 w-4" /> {driver.phone}
          </span>
        )}
        {driver.email && (
          <span className="flex items-center gap-1.5">
            <Mail className="h-4 w-4" /> {driver.email}
          </span>
        )}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Completed loads" value={completed.length} sub={`${driver.loads.length} total`} />
        <Stat label="Revenue hauled" value={money(revenue)} sub={fmtMiles(totalMiles)} />
        <Stat label="Lifetime earnings" value={money(totalEarned)} sub={`${driver.driverSplitPct}% split`} />
        <Stat label="Paid via settlements" value={money(settledPaid)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Settlement history">
          {driver.settlements.length === 0 ? (
            <p className="text-sm text-slate-400">No settlements on record.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {driver.settlements.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2">
                  <div>
                    <Link href={`/settlements/${s.id}`} className="text-sm font-medium text-brand-700 hover:underline">
                      {shortDate(s.periodStart)} – {shortDate(s.periodEnd)}
                    </Link>
                    <p className="text-xs text-slate-400">{s.status}</p>
                  </div>
                  <span className="text-sm font-semibold text-slate-900">{money(s.totalDriverPay)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="At a glance">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-400">Pay type</dt>
              <dd className="text-slate-700">{PAY_TYPES[driver.payType as keyof typeof PAY_TYPES]?.label}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-400">Avg $/mi</dt>
              <dd className="text-slate-700">{completed.length ? rpm(revenue / (totalMiles || 1)) : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-400">CDL expires</dt>
              <dd className="text-slate-700">{driver.cdlExpiresAt ? shortDate(driver.cdlExpiresAt) : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-400">Joined</dt>
              <dd className="text-slate-700">{shortDate(driver.createdAt)}</dd>
            </div>
          </dl>
        </Section>
      </div>

      <div className="mt-4">
        <Section title={`Load history (${driver.loads.length})`}>
          {driver.loads.length === 0 ? (
            <EmptyState title="No loads on record" description="This driver hasn't run any loads yet." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {driver.loads.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link href={`/loads/${l.id}`} className="font-medium text-brand-700 hover:underline">
                        {l.loadNumber}
                      </Link>
                      <LoadStatusBadge status={l.status} />
                    </div>
                    <p className="truncate text-xs text-slate-500">
                      {lane(l.originCity, l.originState, l.destCity, l.destState)} · {l.broker?.companyName ?? "—"}
                      {l.truck ? ` · Unit ${l.truck.unitNumber}` : ""} · {shortDate(l.createdAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold text-slate-900">{money(l.agreedRate)}</p>
                    <p className="text-xs text-slate-400">{rpm(l.ratePerMile)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
