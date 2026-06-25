import { Trash2, Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { PageHeader, Section, Stat } from "@/components/ui";
import { Badge } from "@/components/badges";
import { SubmitButton } from "@/components/SubmitButton";
import { shortDate, relativeFromNow, miles as fmtMiles, money } from "@/lib/format";
import { COMPLIANCE_DOC_TYPES, MAINTENANCE_TYPES } from "@/lib/constants";
import { addComplianceDoc, deleteComplianceDoc, addMaintenance, deleteMaintenance } from "./actions";

export const metadata = { title: "Compliance" };
export const dynamic = "force-dynamic";

interface ExpItem {
  key: string;
  entity: string;
  type: string;
  expiresAt: Date;
  reminderDays: number;
  docId?: number;
}

function expTone(d: Date, reminderDays: number): "red" | "amber" | "green" {
  const days = Math.floor((d.getTime() - Date.now()) / 86400000);
  if (days < 0) return "red";
  if (days <= reminderDays) return "amber";
  return "green";
}

export default async function CompliancePage() {
  const [drivers, docs, ifta, trucks, maintenance] = await Promise.all([
    prisma.driver.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.complianceDoc.findMany(),
    prisma.iftaMile.groupBy({ by: ["state"], _sum: { miles: true } }),
    prisma.truck.findMany({ where: { active: true }, orderBy: { unitNumber: "asc" } }),
    prisma.maintenanceRecord.findMany({ include: { truck: true }, orderBy: { serviceDate: "desc" } }),
  ]);

  // Unified expiration list: driver CDL/med-card + generic compliance docs.
  const items: ExpItem[] = [];
  for (const d of drivers) {
    if (d.cdlExpiresAt) items.push({ key: `cdl-${d.id}`, entity: d.name, type: "CDL", expiresAt: d.cdlExpiresAt, reminderDays: 30 });
    if (d.medCardExpiresAt)
      items.push({ key: `med-${d.id}`, entity: d.name, type: "Medical Card", expiresAt: d.medCardExpiresAt, reminderDays: 30 });
  }
  for (const doc of docs) {
    items.push({
      key: `doc-${doc.id}`,
      entity: doc.label ?? doc.entityType,
      type: COMPLIANCE_DOC_TYPES[doc.docType as keyof typeof COMPLIANCE_DOC_TYPES] ?? doc.docType,
      expiresAt: doc.expiresAt,
      reminderDays: doc.reminderDays,
      docId: doc.id,
    });
  }
  items.sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime());

  const expiringSoon = items.filter((i) => expTone(i.expiresAt, i.reminderDays) !== "green").length;
  const iftaTotal = ifta.reduce((s, r) => s + (r._sum.miles ?? 0), 0);

  return (
    <>
      <PageHeader title="Compliance" description="Document expirations, IFTA miles, and truck maintenance." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Expiring / expired" value={expiringSoon} tone={expiringSoon > 0 ? "amber" : "green"} />
        <Stat label="IFTA miles tracked" value={fmtMiles(iftaTotal)} />
        <Stat label="Service records" value={maintenance.length} />
      </div>

      {/* Expirations */}
      <Section title="Document expirations" description="CDL, medical cards, insurance, registrations — with reminders.">
        <ul className="divide-y divide-slate-100">
          {items.map((i) => {
            const tone = expTone(i.expiresAt, i.reminderDays);
            return (
              <li key={i.key} className="flex items-center justify-between py-2">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {i.entity} <span className="font-normal text-slate-500">· {i.type}</span>
                  </p>
                  <p className="text-xs text-slate-400">
                    Expires {shortDate(i.expiresAt)} ({relativeFromNow(i.expiresAt)})
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={tone}>{tone === "red" ? "Expired" : tone === "amber" ? "Due soon" : "OK"}</Badge>
                  {i.docId && (
                    <form action={deleteComplianceDoc}>
                      <input type="hidden" name="docId" value={i.docId} />
                      <button type="submit" className="text-slate-300 hover:text-decline-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium text-brand-700">
            <Plus className="mr-1 inline h-4 w-4" /> Add an expiration to track
          </summary>
          <form action={addComplianceDoc} className="mt-3 grid gap-3 sm:grid-cols-5 sm:items-end">
            <div>
              <label className="label">Type</label>
              <select name="docType" className="input">
                {Object.entries(COMPLIANCE_DOC_TYPES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Label</label>
              <input name="label" placeholder="e.g. Unit 104 plate" className="input" />
            </div>
            <div>
              <label className="label">Expires</label>
              <input name="expiresAt" type="date" required className="input" />
            </div>
            <div>
              <label className="label">Remind (days)</label>
              <input name="reminderDays" type="number" defaultValue={30} className="input" />
            </div>
            <div className="sm:col-span-5">
              <SubmitButton variant="primary" pendingLabel="Adding…">
                Add
              </SubmitButton>
            </div>
          </form>
        </details>
      </Section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* IFTA */}
        <Section title="IFTA miles by state" description="Aggregated across all loads.">
          {ifta.length === 0 ? (
            <p className="text-sm text-slate-400">No IFTA miles recorded yet.</p>
          ) : (
            <ul className="text-sm">
              {ifta
                .sort((a, b) => (b._sum.miles ?? 0) - (a._sum.miles ?? 0))
                .map((r) => (
                  <li key={r.state} className="flex justify-between border-b border-slate-100 py-1.5">
                    <span className="font-medium text-slate-700">{r.state}</span>
                    <span className="text-slate-500">{fmtMiles(r._sum.miles ?? 0)}</span>
                  </li>
                ))}
            </ul>
          )}
        </Section>

        {/* Add maintenance */}
        <Section title="Log maintenance">
          <form action={addMaintenance} className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Truck</label>
              <select name="truckId" className="input" required>
                {trucks.map((t) => (
                  <option key={t.id} value={t.id}>
                    Unit {t.unitNumber}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Type</label>
              <select name="type" className="input">
                {Object.entries(MAINTENANCE_TYPES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Description</label>
              <input name="description" required className="input" placeholder="e.g. PM service — oil, filters" />
            </div>
            <div>
              <label className="label">Service date</label>
              <input name="serviceDate" type="date" required className="input" />
            </div>
            <div>
              <label className="label">Cost ($)</label>
              <input name="cost" type="number" className="input" />
            </div>
            <div>
              <label className="label">Odometer</label>
              <input name="odometer" type="number" className="input" />
            </div>
            <div>
              <label className="label">Next due</label>
              <input name="nextDueDate" type="date" className="input" />
            </div>
            <div className="sm:col-span-2">
              <SubmitButton variant="primary" pendingLabel="Saving…">
                Log service
              </SubmitButton>
            </div>
          </form>
        </Section>
      </div>

      {/* Maintenance log */}
      <div className="mt-4">
        <Section title="Maintenance & service log">
          {maintenance.length === 0 ? (
            <p className="text-sm text-slate-400">No service records yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {maintenance.map((m) => (
                <li key={m.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      Unit {m.truck.unitNumber} · {MAINTENANCE_TYPES[m.type as keyof typeof MAINTENANCE_TYPES] ?? m.type}
                    </p>
                    <p className="text-xs text-slate-500">{m.description}</p>
                    <p className="text-xs text-slate-400">
                      {shortDate(m.serviceDate)}
                      {m.odometer ? ` · ${m.odometer.toLocaleString()} mi` : ""}
                      {m.nextDueDate ? ` · next ${shortDate(m.nextDueDate)}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-slate-700">{money(m.cost)}</span>
                    <form action={deleteMaintenance}>
                      <input type="hidden" name="recordId" value={m.id} />
                      <button type="submit" className="text-slate-300 hover:text-decline-600">
                        <Trash2 className="h-4 w-4" />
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
