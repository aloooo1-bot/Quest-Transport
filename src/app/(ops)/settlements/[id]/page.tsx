import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { PrintButton } from "@/components/PrintButton";
import { Badge } from "@/components/badges";
import { money, shortDate, lane } from "@/lib/format";
import { PAY_TYPES } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function SettlementDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [settlement, company] = await Promise.all([
    prisma.settlement.findUnique({
      where: { id: Number(id) },
      include: { driver: true, items: { include: { load: true } } },
    }),
    prisma.companyProfile.findUnique({ where: { id: 1 } }),
  ]);
  if (!settlement) notFound();

  return (
    <>
      <div className="mb-4 flex items-center justify-between no-print">
        <Link href="/settlements" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
          <ArrowLeft className="h-4 w-4" /> Settlements
        </Link>
        <PrintButton />
      </div>

      <div className="card print-sheet mx-auto max-w-3xl p-6 sm:p-8">
        {/* Statement header */}
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900">{company?.legalName ?? "Quest Transport LLC"}</h1>
            <p className="text-sm text-slate-500">
              {[company?.city, company?.state].filter(Boolean).join(", ")}
            </p>
            {company?.mcNumber && (
              <p className="text-xs text-slate-400">
                {company.mcNumber} · DOT {company.dotNumber}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">Settlement</p>
            <Badge tone={settlement.status === "PAID" ? "green" : "amber"}>{settlement.status}</Badge>
          </div>
        </div>

        {/* Driver + period */}
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">Driver</p>
            <p className="font-semibold text-slate-900">{settlement.driver.name}</p>
            <p className="text-slate-500">
              {PAY_TYPES[settlement.driver.payType as keyof typeof PAY_TYPES]?.label}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wide text-slate-400">Pay period</p>
            <p className="font-semibold text-slate-900">
              {shortDate(settlement.periodStart)} – {shortDate(settlement.periodEnd)}
            </p>
            {settlement.paidAt && <p className="text-slate-500">Paid {shortDate(settlement.paidAt)}</p>}
          </div>
        </div>

        {/* Line items */}
        <table className="mt-6 w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
              <th className="py-2">Load</th>
              <th className="py-2">Lane</th>
              <th className="py-2 text-right">Gross</th>
              <th className="py-2 text-right">Split</th>
              <th className="py-2 text-right">Driver pay</th>
            </tr>
          </thead>
          <tbody>
            {settlement.items.map((it) => (
              <tr key={it.id} className="border-b border-slate-100">
                <td className="py-2 font-medium text-slate-700">{it.load.loadNumber}</td>
                <td className="py-2 text-slate-500">
                  {lane(it.load.originCity, it.load.originState, it.load.destCity, it.load.destState)}
                </td>
                <td className="py-2 text-right text-slate-700">{money(it.grossRate)}</td>
                <td className="py-2 text-right text-slate-500">{it.splitPct}%</td>
                <td className="py-2 text-right font-semibold text-slate-900">{money(it.driverPay)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="text-sm">
              <td colSpan={2} className="pt-4 font-semibold text-slate-900">
                Totals ({settlement.items.length} loads)
              </td>
              <td className="pt-4 text-right text-slate-600">{money(settlement.totalGross)}</td>
              <td></td>
              <td className="pt-4 text-right text-lg font-bold text-slate-900">
                {money(settlement.totalDriverPay)}
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="pt-1 text-right text-xs text-slate-400">
                Company retains
              </td>
              <td className="pt-1 text-right text-xs text-slate-400">{money(settlement.totalCompanyKeep)}</td>
            </tr>
          </tfoot>
        </table>

        <p className="mt-8 text-xs text-slate-400">
          Generated by Quest Transport · pay computed per driver pay-type.
        </p>
      </div>
    </>
  );
}
