import Link from "next/link";
import { prisma } from "@/lib/db";
import { PageHeader, Section, Stat, EmptyState } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { Badge } from "@/components/badges";
import { money, shortDate } from "@/lib/format";
import { calcPay } from "@/lib/pay";
import { PAY_TYPES } from "@/lib/constants";
import { generateSettlement, markSettlementPaid, deleteSettlement } from "./actions";

export const metadata = { title: "Settlements" };
export const dynamic = "force-dynamic";

const SETTLEABLE = ["DELIVERED", "POD_RECEIVED", "INVOICED", "PAID"];

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export default async function SettlementsPage() {
  const [drivers, unsettledLoads, settlements] = await Promise.all([
    prisma.driver.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.load.findMany({
      where: { status: { in: SETTLEABLE }, settlementItem: { is: null }, driverId: { not: null } },
      include: { driver: true },
    }),
    prisma.settlement.findMany({ include: { driver: true, items: true }, orderBy: { createdAt: "desc" } }),
  ]);

  // Running unsettled totals per driver.
  const owedByDriver = new Map<number, { name: string; payType: string; loads: number; driverPay: number }>();
  for (const l of unsettledLoads) {
    if (!l.driver) continue;
    const p = calcPay(l.agreedRate, l.driver.driverSplitPct);
    const cur = owedByDriver.get(l.driver.id) ?? {
      name: l.driver.name,
      payType: l.driver.payType,
      loads: 0,
      driverPay: 0,
    };
    cur.loads += 1;
    cur.driverPay += p.driverPay;
    owedByDriver.set(l.driver.id, cur);
  }

  const totalOwed = [...owedByDriver.values()].reduce((s, d) => s + d.driverPay, 0);
  const now = new Date();
  const twoWeeksAgo = new Date(Date.now() - 14 * 86400000);

  return (
    <>
      <PageHeader title="Settlements / Driver Pay" description="Per-load pay by driver type, with printable statements." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Owed to drivers (unsettled)" value={money(totalOwed)} tone="amber" />
        <Stat label="Drivers with pay due" value={owedByDriver.size} />
        <Stat label="Settlements on file" value={settlements.length} />
      </div>

      {/* Running totals + generate */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Owed to each driver" description="Completed loads not yet on a settlement.">
          {owedByDriver.size === 0 ? (
            <p className="text-sm text-slate-400">Everything completed has been settled. 🎉</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {[...owedByDriver.entries()].map(([id, d]) => (
                <li key={id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{d.name}</p>
                    <p className="text-xs text-slate-500">
                      {PAY_TYPES[d.payType as keyof typeof PAY_TYPES]?.label} · {d.loads} load
                      {d.loads === 1 ? "" : "s"}
                    </p>
                  </div>
                  <span className="font-semibold text-slate-900">{money(d.driverPay)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Generate a settlement" description="Picks completed, unsettled loads in the period.">
          <form action={generateSettlement} className="space-y-3">
            <div>
              <label className="label">Driver</label>
              <select name="driverId" className="input" required>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {PAY_TYPES[d.payType as keyof typeof PAY_TYPES]?.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Period start</label>
                <input name="periodStart" type="date" defaultValue={isoDate(twoWeeksAgo)} className="input" />
              </div>
              <div>
                <label className="label">Period end</label>
                <input name="periodEnd" type="date" defaultValue={isoDate(now)} className="input" />
              </div>
            </div>
            <SubmitButton variant="primary" pendingLabel="Generating…">
              Generate statement
            </SubmitButton>
          </form>
        </Section>
      </div>

      {/* Existing settlements */}
      <div className="mt-4">
        <Section title="Settlement statements">
          {settlements.length === 0 ? (
            <EmptyState title="No settlements yet" description="Generate one above to produce a printable statement." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {settlements.map((s) => (
                <li key={s.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <Link href={`/settlements/${s.id}`} className="text-sm font-semibold text-brand-700 hover:underline">
                      {s.driver.name}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {shortDate(s.periodStart)} – {shortDate(s.periodEnd)} · {s.items.length} loads
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-sm font-semibold text-slate-900">{money(s.totalDriverPay)}</p>
                      <p className="text-xs text-slate-400">gross {money(s.totalGross)}</p>
                    </div>
                    <Badge tone={s.status === "PAID" ? "green" : "amber"}>{s.status}</Badge>
                    {s.status !== "PAID" && (
                      <form action={markSettlementPaid}>
                        <input type="hidden" name="settlementId" value={s.id} />
                        <SubmitButton variant="secondary" className="py-1.5" pendingLabel="…">
                          Mark paid
                        </SubmitButton>
                      </form>
                    )}
                    <form action={deleteSettlement}>
                      <input type="hidden" name="settlementId" value={s.id} />
                      <button type="submit" className="text-xs text-slate-400 hover:text-decline-600">
                        Delete
                      </button>
                    </form>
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
