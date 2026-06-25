import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Trash2, ExternalLink, MapPin, Building2, User } from "lucide-react";
import { prisma } from "@/lib/db";
import { LoadStatusBadge } from "@/components/badges";
import { Section } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { DocumentUpload } from "@/components/DocumentUpload";
import { LOAD_STATUS, LOAD_LIFECYCLE, DOCUMENT_TYPES, EQUIPMENT_TYPES, type LoadStatus } from "@/lib/constants";
import { money, rpm, miles as fmtMiles, dateTime, shortDate, lane } from "@/lib/format";
import { calcPay } from "@/lib/pay";
import { advanceLoadStatus, cancelLoad, reassignLoad, updateLoad } from "../actions";
import { deleteDocument } from "@/app/(ops)/documents/actions";

export const dynamic = "force-dynamic";

export default async function LoadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const load = await prisma.load.findUnique({
    where: { id: Number(id) },
    include: {
      broker: true,
      driver: true,
      truck: true,
      documents: { orderBy: { uploadedAt: "desc" } },
      invoice: true,
      iftaMiles: true,
    },
  });
  if (!load) notFound();

  const trucks = await prisma.truck.findMany({
    where: { active: true },
    include: { assignedDriver: true },
    orderBy: { unitNumber: "asc" },
  });

  const status = load.status as LoadStatus;
  const currentIdx = LOAD_LIFECYCLE.indexOf(status);
  const nextStatus = currentIdx >= 0 && currentIdx < LOAD_LIFECYCLE.length - 1 ? LOAD_LIFECYCLE[currentIdx + 1] : null;
  const terminal = status === "PAID" || status === "CANCELLED";

  const pay = load.driver ? calcPay(load.agreedRate, load.driver.driverSplitPct) : null;

  return (
    <>
      <Link href="/loads" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="h-4 w-4" /> Active Loads
      </Link>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{load.loadNumber}</h1>
            <LoadStatusBadge status={load.status} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {lane(load.originCity, load.originState, load.destCity, load.destState)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {nextStatus && (
            <form action={advanceLoadStatus}>
              <input type="hidden" name="loadId" value={load.id} />
              <input type="hidden" name="target" value={nextStatus} />
              <SubmitButton variant="primary" pendingLabel="Updating…">
                Mark {LOAD_STATUS[nextStatus]}
              </SubmitButton>
            </form>
          )}
          {load.invoice && (
            <Link href={`/invoicing#inv-${load.invoice.id}`} className="btn-secondary">
              <FileText className="h-4 w-4" /> Invoice
            </Link>
          )}
          {!terminal && (
            <form action={cancelLoad}>
              <input type="hidden" name="loadId" value={load.id} />
              <SubmitButton variant="decline" pendingLabel="…">
                Cancel
              </SubmitButton>
            </form>
          )}
        </div>
      </div>

      {/* Lifecycle stepper */}
      <Section title="Lifecycle">
        <ol className="flex flex-wrap gap-2">
          {LOAD_LIFECYCLE.map((s, i) => {
            const done = currentIdx >= 0 && i <= currentIdx && status !== "CANCELLED";
            const isCurrent = s === status;
            return (
              <li
                key={s}
                className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                  isCurrent
                    ? "bg-brand-700 text-white"
                    : done
                      ? "bg-accept-50 text-accept-700"
                      : "bg-slate-100 text-slate-400"
                }`}
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full border text-[10px]">
                  {i + 1}
                </span>
                {LOAD_STATUS[s]}
              </li>
            );
          })}
          {status === "CANCELLED" && (
            <li className="rounded-full bg-decline-50 px-3 py-1 text-xs font-semibold text-decline-700">
              Cancelled
            </li>
          )}
        </ol>
      </Section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Load details */}
        <Section title="Load details">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Detail label="Equipment" value={EQUIPMENT_TYPES[load.equipmentType as keyof typeof EQUIPMENT_TYPES] ?? load.equipmentType} />
            <Detail label="Weight" value={load.weightLbs ? `${load.weightLbs.toLocaleString()} lbs` : "—"} />
            <Detail label="Loaded miles" value={fmtMiles(load.loadedMiles)} />
            <Detail label="Round-trip miles" value={fmtMiles(load.tripMiles)} />
            <Detail label="Commodity" value={load.commodity ?? "—"} />
            <Detail label="Created" value={shortDate(load.createdAt)} />
            <Detail label="Pickup" value={load.pickupStart ? dateTime(load.pickupStart) : "—"} />
            <Detail label="Delivery" value={load.deliveryStart ? dateTime(load.deliveryStart) : "—"} />
            {load.deliveredAt && <Detail label="Delivered" value={dateTime(load.deliveredAt)} />}
            {load.podReceivedAt && <Detail label="POD received" value={dateTime(load.podReceivedAt)} />}
          </dl>
        </Section>

        {/* Financials */}
        <Section title="Financials">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Detail label="Agreed rate" value={money(load.agreedRate)} strong />
            <Detail label="Rate / mile" value={rpm(load.ratePerMile)} />
            {pay && (
              <>
                <Detail label={`Driver pay (${pay.driverPct}%)`} value={money(pay.driverPay)} />
                <Detail label={`Company keep (${pay.companyPct}%)`} value={money(pay.companyKeep)} />
              </>
            )}
            <Detail
              label="Invoice"
              value={load.invoice ? `${load.invoice.invoiceNumber} · ${load.invoice.status}` : "Not yet"}
            />
          </dl>
        </Section>

        {/* Broker */}
        <Section title="Broker">
          {load.broker ? (
            <div className="space-y-1 text-sm">
              <p className="flex items-center gap-2 font-medium text-slate-900">
                <Building2 className="h-4 w-4 text-slate-400" />
                <Link href={`/brokers/${load.broker.id}`} className="hover:underline">
                  {load.broker.companyName}
                </Link>
              </p>
              {load.broker.contactName && <p className="text-slate-600">{load.broker.contactName}</p>}
              {load.broker.contactPhone && <p className="text-slate-500">{load.broker.contactPhone}</p>}
              <p className="text-xs text-slate-400">Terms: net {load.broker.paymentTermsDays} days</p>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No broker linked.</p>
          )}
        </Section>

        {/* Assignment + reassign */}
        <Section title="Assignment">
          <p className="flex items-center gap-2 text-sm font-medium text-slate-900">
            <User className="h-4 w-4 text-slate-400" />
            {load.driver?.name ?? "Unassigned"}
            {load.truck && <span className="text-slate-500">· Unit {load.truck.unitNumber}</span>}
          </p>
          {load.driver && (
            <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
              <MapPin className="h-3 w-3" />
              {[load.driver.homeCity, load.driver.homeState].filter(Boolean).join(", ")}
            </p>
          )}
          {!terminal && (
            <form action={reassignLoad} className="mt-3 flex gap-2">
              <input type="hidden" name="loadId" value={load.id} />
              <select name="truckId" defaultValue={load.truckId ?? ""} className="input flex-1 py-1.5">
                {trucks.map((t) => (
                  <option key={t.id} value={t.id}>
                    Unit {t.unitNumber} — {t.assignedDriver?.name ?? "no driver"}
                  </option>
                ))}
              </select>
              <SubmitButton variant="secondary" className="py-1.5" pendingLabel="…">
                Reassign
              </SubmitButton>
            </form>
          )}
        </Section>
      </div>

      {/* Documents */}
      <div className="mt-4">
        <Section title="Documents" description="Rate confirmations, BOLs, and PODs — auto-filed to this load.">
          <DocumentUpload loadId={load.id} defaultType="POD" />
          {load.documents.length > 0 ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {load.documents.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">{d.fileName}</p>
                      <p className="text-xs text-slate-400">
                        {DOCUMENT_TYPES[d.type as keyof typeof DOCUMENT_TYPES] ?? d.type} ·{" "}
                        {shortDate(d.uploadedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <a href={d.url} target="_blank" className="text-brand-700 hover:text-brand-800" rel="noreferrer">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                    <form action={deleteDocument}>
                      <input type="hidden" name="documentId" value={d.id} />
                      <button type="submit" className="text-slate-400 hover:text-decline-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-400">No documents yet.</p>
          )}
        </Section>
      </div>

      {/* Edit + IFTA */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Section title="Edit load">
          <form action={updateLoad} className="space-y-3">
            <input type="hidden" name="loadId" value={load.id} />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Agreed rate ($)</label>
                <input name="agreedRate" type="number" defaultValue={load.agreedRate} className="input" />
              </div>
              <div>
                <label className="label">Loaded miles</label>
                <input name="loadedMiles" type="number" defaultValue={load.loadedMiles ?? ""} className="input" />
              </div>
            </div>
            <div>
              <label className="label">Notes</label>
              <textarea name="notes" rows={2} defaultValue={load.notes ?? ""} className="input" />
            </div>
            <SubmitButton variant="secondary" pendingLabel="Saving…">
              Save changes
            </SubmitButton>
          </form>
        </Section>

        <Section title="IFTA miles by state" description="Tracked per load for fuel-tax reporting.">
          {load.iftaMiles.length > 0 ? (
            <ul className="text-sm">
              {load.iftaMiles.map((m) => (
                <li key={m.id} className="flex justify-between border-b border-slate-100 py-1.5">
                  <span className="font-medium text-slate-700">{m.state}</span>
                  <span className="text-slate-500">{fmtMiles(m.miles)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-400">No IFTA breakdown recorded.</p>
          )}
        </Section>
      </div>
    </>
  );
}

function Detail({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className={strong ? "font-semibold text-slate-900" : "text-slate-700"}>{value}</dd>
    </div>
  );
}
