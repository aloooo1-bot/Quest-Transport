import Link from "next/link";
import { CalendarDays, List } from "lucide-react";
import { prisma } from "@/lib/db";
import { PageHeader, EmptyState } from "@/components/ui";
import { LoadStatusBadge } from "@/components/badges";
import { LOAD_STATUS } from "@/lib/constants";
import { money, rpm, miles as fmtMiles, shortDate, lane } from "@/lib/format";
import { LoadCalendar, type CalView } from "./LoadCalendar";
import type { Prisma } from "@prisma/client";

export const metadata = { title: "Active Loads" };
export const dynamic = "force-dynamic";

function parseFocusDate(d?: string): Date {
  if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, mo, day] = d.split("-").map(Number);
    const dt = new Date(y, mo - 1, day);
    if (!Number.isNaN(dt.getTime())) return dt;
  }
  return new Date();
}

export default async function LoadsPage({
  searchParams,
}: {
  searchParams: Promise<{
    view?: string;
    cal?: string;
    date?: string;
    status?: string;
    driver?: string;
    broker?: string;
    q?: string;
  }>;
}) {
  const sp = await searchParams;
  const view = sp.view === "list" ? "list" : "calendar";

  const ViewToggle = (
    <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
      <Link
        href="/loads?view=calendar"
        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${
          view === "calendar" ? "bg-brand-700 text-white" : "text-slate-600 hover:bg-slate-50"
        }`}
      >
        <CalendarDays className="h-4 w-4" /> Calendar
      </Link>
      <Link
        href="/loads?view=list"
        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${
          view === "list" ? "bg-brand-700 text-white" : "text-slate-600 hover:bg-slate-50"
        }`}
      >
        <List className="h-4 w-4" /> List
      </Link>
    </div>
  );

  // ── Calendar view (default) ────────────────────────────────────────────────
  if (view === "calendar") {
    const cal: CalView = (["day", "week", "month"] as const).includes(sp.cal as CalView)
      ? (sp.cal as CalView)
      : "month";
    const focusDate = parseFocusDate(sp.date);
    const loads = await prisma.load.findMany({
      where: { status: { not: "CANCELLED" } },
      select: {
        id: true,
        loadNumber: true,
        status: true,
        originCity: true,
        originState: true,
        destCity: true,
        destState: true,
        pickupStart: true,
        deliveryStart: true,
        createdAt: true,
        agreedRate: true,
        driver: { select: { name: true } },
        truck: { select: { unitNumber: true } },
        broker: { select: { companyName: true } },
      },
    });

    return (
      <>
        <PageHeader title="Active Loads" description="Each load on its pickup day. Tap any load to open it." actions={ViewToggle} />
        <LoadCalendar loads={loads} cal={cal} focusDate={focusDate} />
      </>
    );
  }

  // ── List view (filterable) ─────────────────────────────────────────────────
  const where: Prisma.LoadWhereInput = {};
  if (sp.status && sp.status in LOAD_STATUS) where.status = sp.status;
  if (sp.driver) where.driverId = Number(sp.driver);
  if (sp.broker) where.brokerId = Number(sp.broker);
  if (sp.q) {
    where.OR = [
      { loadNumber: { contains: sp.q } },
      { originCity: { contains: sp.q } },
      { destCity: { contains: sp.q } },
      { commodity: { contains: sp.q } },
    ];
  }

  const [loads, drivers, brokers, statusCounts] = await Promise.all([
    prisma.load.findMany({
      where,
      include: { broker: true, driver: true, truck: true },
      orderBy: { createdAt: "desc" },
    }),
    // Include former drivers so their past loads stay filterable.
    prisma.driver.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }] }),
    prisma.broker.findMany({ orderBy: { companyName: "asc" } }),
    prisma.load.groupBy({ by: ["status"], _count: true }),
  ]);

  const countFor = (s: string) => statusCounts.find((c) => c.status === s)?._count ?? 0;
  const activeCount = countFor("ASSIGNED") + countFor("IN_TRANSIT");

  return (
    <>
      <PageHeader
        title="Active Loads"
        description={`${activeCount} in motion · ${loads.length} shown`}
        actions={ViewToggle}
      />

      {/* Filters */}
      <form method="get" className="card mb-4 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-5">
        <input type="hidden" name="view" value="list" />
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search load #, city, commodity…"
          className="input lg:col-span-2"
        />
        <select name="status" defaultValue={sp.status ?? ""} className="input">
          <option value="">All statuses</option>
          {Object.entries(LOAD_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select name="driver" defaultValue={sp.driver ?? ""} className="input">
          <option value="">All drivers</option>
          {drivers.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
              {d.active ? "" : " (former)"}
            </option>
          ))}
        </select>
        <select name="broker" defaultValue={sp.broker ?? ""} className="input">
          <option value="">All brokers</option>
          {brokers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.companyName}
            </option>
          ))}
        </select>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
          <button type="submit" className="btn-primary">
            Apply filters
          </button>
          <Link href="/loads?view=list" className="btn-secondary">
            Clear
          </Link>
        </div>
      </form>

      {loads.length === 0 ? (
        <EmptyState
          title="No loads match"
          description="Accept a quote on the dashboard to turn it into a live load, or clear your filters."
          action={
            <Link href="/dashboard" className="btn-primary">
              Go to triage
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {loads.map((l) => (
            <Link
              key={l.id}
              href={`/loads/${l.id}`}
              className="card block p-4 transition-colors hover:border-brand-300 hover:bg-brand-50/30"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{l.loadNumber}</span>
                    <LoadStatusBadge status={l.status} />
                  </div>
                  <p className="mt-0.5 truncate text-sm text-slate-700">
                    {lane(l.originCity, l.originState, l.destCity, l.destState)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {l.broker?.companyName ?? "—"} · {l.driver?.name ?? "Unassigned"}
                    {l.truck ? ` · Unit ${l.truck.unitNumber}` : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold text-slate-900">{money(l.agreedRate)}</p>
                  <p className="text-xs text-slate-500">
                    {rpm(l.ratePerMile)} · {fmtMiles(l.tripMiles)}
                  </p>
                  <p className="text-xs text-slate-400">{shortDate(l.pickupStart)}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
