import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/db";
import { Section, Stat } from "@/components/ui";
import { BrokerRatingBadge, AuthorityBadge, LoadStatusBadge } from "@/components/badges";
import { SubmitButton } from "@/components/SubmitButton";
import { money, rpm, shortDate, dateTime, lane } from "@/lib/format";
import { isFmcsaConfigured, saferUrl } from "@/lib/fmcsa";
import { BROKER_RATING } from "@/lib/constants";
import { updateBroker, runAuthorityCheck } from "../actions";

export const dynamic = "force-dynamic";

export default async function BrokerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const broker = await prisma.broker.findUnique({
    where: { id: Number(id) },
    include: {
      loads: { include: { truck: true }, orderBy: { createdAt: "desc" } },
      quotes: true,
      invoices: true,
    },
  });
  if (!broker) notFound();

  const completed = broker.loads.filter((l) => ["DELIVERED", "POD_RECEIVED", "INVOICED", "PAID"].includes(l.status));
  const revenue = completed.reduce((s, l) => s + l.agreedRate, 0);
  const avgRpm = completed.length ? completed.reduce((s, l) => s + (l.ratePerMile ?? 0), 0) / completed.length : 0;
  const lanes = [...new Set(broker.loads.map((l) => `${l.originState} → ${l.destState}`))];
  const paid = broker.invoices.filter((i) => i.paidAt);
  const avgDaysToPay = paid.length
    ? paid.reduce((s, i) => s + (i.paidAt!.getTime() - i.issueDate.getTime()) / 86400000, 0) / paid.length
    : null;
  const accepted = broker.quotes.filter((q) => q.status === "ACCEPTED").length;
  const countered = broker.quotes.filter((q) => q.status === "COUNTERED").length;
  const declined = broker.quotes.filter((q) => q.status === "DECLINED").length;

  let authMessage: string | null = null;
  if (broker.authorityRaw) {
    try {
      authMessage = (JSON.parse(broker.authorityRaw) as { message?: string }).message ?? null;
    } catch {
      authMessage = null;
    }
  }

  return (
    <>
      <Link href="/brokers" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="h-4 w-4" /> Brokers
      </Link>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{broker.companyName}</h1>
        <BrokerRatingBadge rating={broker.rating} />
        <AuthorityBadge status={broker.authorityStatus} />
        {broker.bondOnFile && <span className="badge bg-accept-50 text-accept-700">Bonded</span>}
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenue" value={money(revenue)} sub={`${completed.length} completed loads`} />
        <Stat label="Avg $/mi" value={avgRpm ? rpm(avgRpm) : "—"} />
        <Stat label="Avg days-to-pay" value={avgDaysToPay != null ? `${avgDaysToPay.toFixed(0)}d` : "—"} />
        <Stat label="Quotes A/C/D" value={`${accepted}/${countered}/${declined}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* FMCSA authority */}
        <Section title="FMCSA authority" description="Verify active + bonded status before hauling.">
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <AuthorityBadge status={broker.authorityStatus} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Bond on file</span>
              <span className={broker.bondOnFile ? "font-medium text-accept-600" : "text-slate-400"}>
                {broker.bondOnFile ? "Yes" : "Not confirmed"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Last checked</span>
              <span className="text-slate-700">
                {broker.authorityCheckedAt ? dateTime(broker.authorityCheckedAt) : "Never"}
              </span>
            </div>
            {authMessage && <p className="rounded bg-slate-50 p-2 text-xs text-slate-600">{authMessage}</p>}
            {!isFmcsaConfigured() && (
              <p className="rounded bg-counter-50 p-2 text-xs text-counter-700">
                FMCSA API key not set — the check will return &quot;not checked.&quot; Add FMCSA_WEBKEY in
                Settings, or verify on SAFER.
              </p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <form action={runAuthorityCheck}>
                <input type="hidden" name="brokerId" value={broker.id} />
                <SubmitButton variant="primary" className="py-1.5" pendingLabel="Checking…">
                  <ShieldCheck className="h-4 w-4" /> Run authority check
                </SubmitButton>
              </form>
              <a
                href={saferUrl({ mc: broker.mcNumber, dot: broker.dotNumber })}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary py-1.5"
              >
                <ExternalLink className="h-4 w-4" /> SAFER
              </a>
            </div>
          </div>
        </Section>

        {/* Edit */}
        <Section title="Broker details">
          <form action={updateBroker} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="brokerId" value={broker.id} />
            <div className="sm:col-span-2">
              <label className="label">Company</label>
              <input name="companyName" defaultValue={broker.companyName} className="input" />
            </div>
            <div>
              <label className="label">MC number</label>
              <input name="mcNumber" defaultValue={broker.mcNumber ?? ""} className="input" />
            </div>
            <div>
              <label className="label">DOT number</label>
              <input name="dotNumber" defaultValue={broker.dotNumber ?? ""} className="input" />
            </div>
            <div>
              <label className="label">Contact name</label>
              <input name="contactName" defaultValue={broker.contactName ?? ""} className="input" />
            </div>
            <div>
              <label className="label">Contact phone</label>
              <input name="contactPhone" defaultValue={broker.contactPhone ?? ""} className="input" />
            </div>
            <div>
              <label className="label">Contact email</label>
              <input name="contactEmail" defaultValue={broker.contactEmail ?? ""} className="input" />
            </div>
            <div>
              <label className="label">Payment terms (days)</label>
              <input name="paymentTermsDays" type="number" defaultValue={broker.paymentTermsDays} className="input" />
            </div>
            <div>
              <label className="label">Rating</label>
              <select name="rating" defaultValue={broker.rating} className="input">
                {Object.entries(BROKER_RATING).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Notes</label>
              <textarea name="notes" rows={2} defaultValue={broker.notes ?? ""} className="input" />
            </div>
            <div className="sm:col-span-2">
              <SubmitButton variant="secondary" pendingLabel="Saving…">
                Save
              </SubmitButton>
            </div>
          </form>
        </Section>
      </div>

      {/* History */}
      <div className="mt-4">
        <Section title="Load history" description={lanes.length ? `Lanes: ${lanes.join(" · ")}` : undefined}>
          {broker.loads.length === 0 ? (
            <p className="text-sm text-slate-400">No loads with this broker yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {broker.loads.map((l) => (
                <li key={l.id} className="flex items-center justify-between py-2">
                  <div>
                    <Link href={`/loads/${l.id}`} className="text-sm font-medium text-brand-700 hover:underline">
                      {l.loadNumber}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {lane(l.originCity, l.originState, l.destCity, l.destState)} · {shortDate(l.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-right">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{money(l.agreedRate)}</p>
                      <p className="text-xs text-slate-400">{rpm(l.ratePerMile)}</p>
                    </div>
                    <LoadStatusBadge status={l.status} />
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
