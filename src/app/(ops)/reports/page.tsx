import { PageHeader, Stat, Section } from "@/components/ui";
import { money, rpm, miles as fmtMiles } from "@/lib/format";
import { perDriverPnl, monthlyFleetPnl, laneRpm, brokerPerformance, periodTotals } from "@/lib/reports";
import { PAY_TYPES } from "@/lib/constants";

export const metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export default async function ReportsPage() {
  const [totals, driversPnl, months, lanes, brokers] = await Promise.all([
    periodTotals(),
    perDriverPnl(),
    monthlyFleetPnl(6),
    laneRpm(),
    brokerPerformance(),
  ]);

  return (
    <>
      <PageHeader title="Reports & Analytics" description="Per-driver P&L, lane rates, broker performance, and margins." />

      {/* Headline totals */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenue (completed)" value={money(totals.revenue)} sub={`${totals.loads} loads · ${fmtMiles(totals.miles)}`} />
        <Stat label="Driver payouts" value={money(totals.driverPay)} tone="amber" />
        <Stat label="Company truck costs" value={money(totals.companyCosts)} sub="company-owned trucks only" />
        <Stat label="Company net" value={money(totals.companyNet)} tone={totals.companyNet >= 0 ? "green" : "red"} />
      </div>

      {/* Per-driver P&L — the primary view */}
      <Section
        title="Per-driver P&L"
        description="What the company nets from each driver, costed to their arrangement."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
                <th className="py-2 pr-3">Driver</th>
                <th className="py-2 px-3 text-right">Loads</th>
                <th className="py-2 px-3 text-right">Revenue</th>
                <th className="py-2 px-3 text-right">Rev/mi</th>
                <th className="py-2 px-3 text-right">Driver pay</th>
                <th className="py-2 px-3 text-right">Company cost</th>
                <th className="py-2 px-3 text-right">Company net</th>
                <th className="py-2 pl-3 text-right">Margin</th>
              </tr>
            </thead>
            <tbody>
              {driversPnl.map((d) => (
                <tr key={d.driverId} className="border-b border-slate-100">
                  <td className="py-2 pr-3">
                    <div className="font-medium text-slate-800">{d.name}</div>
                    <div className="text-xs text-slate-400">
                      {d.truckUnit ? `Unit ${d.truckUnit}` : "no truck"} ·{" "}
                      {PAY_TYPES[d.payType as keyof typeof PAY_TYPES]?.label ?? d.payType}
                    </div>
                  </td>
                  <td className="py-2 px-3 text-right text-slate-600">{d.loads}</td>
                  <td className="py-2 px-3 text-right text-slate-700">{money(d.revenue)}</td>
                  <td className="py-2 px-3 text-right text-slate-700">{rpm(d.revPerMile)}</td>
                  <td className="py-2 px-3 text-right text-slate-500">{money(d.driverPay)}</td>
                  <td className="py-2 px-3 text-right text-slate-500">
                    {d.companyOwnsTruck ? money(d.companyCosts) : <span className="text-slate-300">—</span>}
                  </td>
                  <td className={`py-2 px-3 text-right font-semibold ${d.companyNet >= 0 ? "text-accept-600" : "text-decline-600"}`}>
                    {money(d.companyNet)}
                  </td>
                  <td className={`py-2 pl-3 text-right ${d.companyNet >= 0 ? "text-accept-600" : "text-decline-600"}`}>
                    {d.marginPct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Costs are attributed by arrangement: <strong>owner-operators</strong> cover their own truck &amp;
          fuel, so the company keeps its cut (a dash means no company truck cost); for the{" "}
          <strong>company driver</strong> and <strong>owner self-driving</strong>, the company bears the
          truck&apos;s fuel + financing/fixed. &quot;Company net&quot; = revenue − driver payout − company cost.
        </p>
      </Section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Monthly fleet P&L */}
        <Section title="Fleet P&L by month">
          {months.length === 0 ? (
            <p className="text-sm text-slate-400">No completed loads yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="py-2">Month</th>
                  <th className="py-2 text-right">Revenue</th>
                  <th className="py-2 text-right">Driver pay</th>
                  <th className="py-2 text-right">Net</th>
                </tr>
              </thead>
              <tbody>
                {months.map((m) => (
                  <tr key={m.month} className="border-b border-slate-100">
                    <td className="py-2 font-medium text-slate-700">{monthLabel(m.month)}</td>
                    <td className="py-2 text-right text-slate-600">{money(m.revenue)}</td>
                    <td className="py-2 text-right text-slate-500">{money(m.driverPay)}</td>
                    <td className={`py-2 text-right font-semibold ${m.net >= 0 ? "text-accept-600" : "text-decline-600"}`}>
                      {money(m.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        {/* Lane RPM */}
        <Section title="Rate-per-mile by lane">
          {lanes.length === 0 ? (
            <p className="text-sm text-slate-400">No completed loads yet.</p>
          ) : (
            <div className="space-y-2">
              {lanes.map((l) => (
                <div key={l.lane}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700">{l.lane}</span>
                    <span className="text-slate-500">
                      {rpm(l.avgRpm)} · {l.loads} loads · {money(l.revenue)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-brand-500"
                      style={{ width: `${Math.min(100, (l.avgRpm / 3) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      {/* Broker performance */}
      <div className="mt-4">
        <Section title="Broker performance" description="Accept/counter/decline rates, revenue, and days-to-pay.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="py-2 pr-3">Broker</th>
                  <th className="py-2 px-3 text-right">Quotes</th>
                  <th className="py-2 px-3 text-right">Accept %</th>
                  <th className="py-2 px-3 text-right">A / C / D</th>
                  <th className="py-2 px-3 text-right">Loads</th>
                  <th className="py-2 px-3 text-right">Revenue</th>
                  <th className="py-2 pl-3 text-right">Avg days-to-pay</th>
                </tr>
              </thead>
              <tbody>
                {brokers.map((b) => (
                  <tr key={b.brokerId} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-medium text-slate-800">{b.company}</td>
                    <td className="py-2 px-3 text-right text-slate-600">{b.quotes}</td>
                    <td className="py-2 px-3 text-right text-slate-700">{b.acceptRate}%</td>
                    <td className="py-2 px-3 text-right text-slate-500">
                      {b.accepted}/{b.countered}/{b.declined}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-600">{b.loads}</td>
                    <td className="py-2 px-3 text-right text-slate-700">{money(b.revenue)}</td>
                    <td className="py-2 pl-3 text-right text-slate-500">
                      {b.avgDaysToPay == null ? "—" : `${b.avgDaysToPay} days`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      </div>
    </>
  );
}
