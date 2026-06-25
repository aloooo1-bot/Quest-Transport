import Link from "next/link";
import { Trash2, Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { getPricingSettings } from "@/lib/pricing";
import { PageHeader, Section } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { channelStatus } from "@/lib/notifications";
import { isAutoMileageAvailable } from "@/lib/mileage";
import { isFmcsaConfigured } from "@/lib/fmcsa";
import { isAutoExtractAvailable } from "@/lib/extraction";
import { PAY_TYPES, EQUIPMENT_TYPES, RPM_BASIS } from "@/lib/constants";
import { rpm, shortDate } from "@/lib/format";
import * as A from "./actions";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

const TABS = [
  { key: "pricing", label: "Pricing rules" },
  { key: "fleet", label: "Trucks & drivers" },
  { key: "company", label: "Company profile" },
  { key: "notifications", label: "Notifications" },
];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function isoDate(d: Date | null | undefined): string {
  return d ? d.toISOString().slice(0, 10) : "";
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const tab = (await searchParams).tab ?? "pricing";

  const [settings, laneRules, dows, drivers, trucks, company] = await Promise.all([
    getPricingSettings(),
    prisma.laneRule.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.dowAdjustment.findMany(),
    prisma.driver.findMany({ orderBy: { name: "asc" } }),
    prisma.truck.findMany({ include: { assignedDriver: true }, orderBy: { unitNumber: "asc" } }),
    prisma.companyProfile.findUnique({ where: { id: 1 } }),
  ]);
  const dowMap = new Map(dows.map((d) => [d.dayOfWeek, d]));
  const channels = channelStatus();

  return (
    <>
      <PageHeader title="Settings" description="Pricing engine, fleet, company profile, and integrations." />

      <div className="mb-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/settings?tab=${t.key}`}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${
              tab === t.key ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {/* ── PRICING ─────────────────────────────────────────────────────────── */}
      {tab === "pricing" && (
        <div className="space-y-4">
          <Section title="Global pricing & feasibility" description="The defaults the rate engine and HOS check use.">
            <form action={A.updatePricingSettings} className="grid gap-4 sm:grid-cols-3">
              <NumField label="Accept floor ($/mi)" name="acceptFloorRpm" step="0.05" value={settings.acceptFloorRpm} />
              <NumField label="Counter floor ($/mi)" name="counterFloorRpm" step="0.05" value={settings.counterFloorRpm} />
              <NumField label="Counter rate ($/mi)" name="counterRate" step="0.05" value={settings.counterRate} />
              <div>
                <label className="label">RPM basis</label>
                <select name="rpmBasis" defaultValue={settings.rpmBasis} className="input">
                  {Object.entries(RPM_BASIS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <NumField label="Reposition factor" name="repositionFactor" step="0.05" value={settings.repositionFactor} />
              <NumField label="Avg speed (mph)" name="avgSpeedMph" step="1" value={settings.avgSpeedMph} />
              <NumField label="Drive hours limit" name="driveHoursLimit" step="0.5" value={settings.driveHoursLimit} />
              <NumField label="Duty hours limit" name="dutyHoursLimit" step="0.5" value={settings.dutyHoursLimit} />
              <NumField label="Appointment dwell (hrs)" name="appointmentDwellHours" step="0.5" value={settings.appointmentDwellHours} />
              <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-3">
                <input type="checkbox" name="declineSendsCounter" defaultChecked={settings.declineSendsCounter} />
                Send a courtesy counter instead of a bare decline on sub-floor offers
              </label>
              <div className="sm:col-span-3">
                <SubmitButton variant="primary" pendingLabel="Saving…">
                  Save pricing
                </SubmitButton>
              </div>
            </form>
          </Section>

          <Section title="Day-of-week adjustments" description="Shift the floors by pickup day (e.g. weekend premiums). $/mi deltas.">
            <form action={A.updateDowAdjustments}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-slate-400">
                      <th className="py-1">Day</th>
                      <th className="py-1">Accept Δ</th>
                      <th className="py-1">Counter floor Δ</th>
                      <th className="py-1">Counter rate Δ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DAYS.map((day, i) => {
                      const d = dowMap.get(i);
                      return (
                        <tr key={i}>
                          <td className="py-1 pr-2 font-medium text-slate-700">{day}</td>
                          <td className="py-1 pr-2">
                            <input name={`accept_${i}`} type="number" step="0.05" defaultValue={d?.acceptAdjustmentRpm ?? 0} className="input py-1" />
                          </td>
                          <td className="py-1 pr-2">
                            <input name={`counterFloor_${i}`} type="number" step="0.05" defaultValue={d?.counterFloorAdjRpm ?? 0} className="input py-1" />
                          </td>
                          <td className="py-1">
                            <input name={`counterRate_${i}`} type="number" step="0.05" defaultValue={d?.counterRateAdjRpm ?? 0} className="input py-1" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-3">
                <SubmitButton variant="secondary" pendingLabel="Saving…">
                  Save day adjustments
                </SubmitButton>
              </div>
            </form>
          </Section>

          <Section title="Lane overrides" description="Per-lane floors that beat the global defaults. Most specific match wins.">
            {laneRules.length > 0 && (
              <ul className="mb-4 divide-y divide-slate-100">
                {laneRules.map((r) => (
                  <li key={r.id} className="flex items-center justify-between py-2 text-sm">
                    <div>
                      <p className="font-medium text-slate-800">
                        {r.label ?? `${r.originState} → ${r.destState}`}
                        {(r.originCity || r.destCity) && (
                          <span className="text-slate-400"> ({r.originCity ?? "*"} → {r.destCity ?? "*"})</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        accept {rpm(r.acceptFloorRpm)} · counter floor {rpm(r.counterFloorRpm)} · counter {rpm(r.counterRate)}
                      </p>
                    </div>
                    <form action={A.deleteLaneRule}>
                      <input type="hidden" name="laneRuleId" value={r.id} />
                      <button type="submit" className="text-slate-300 hover:text-decline-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <details>
              <summary className="cursor-pointer text-sm font-medium text-brand-700">
                <Plus className="mr-1 inline h-4 w-4" /> Add lane override
              </summary>
              <form action={A.addLaneRule} className="mt-3 grid gap-3 sm:grid-cols-4 sm:items-end">
                <input name="label" placeholder="Label" className="input sm:col-span-2" />
                <input name="priority" type="number" placeholder="Priority" defaultValue={1} className="input" />
                <div />
                <input name="originState" maxLength={2} placeholder="Orig state (IL)" required className="input" />
                <input name="originCity" placeholder="Orig city (optional)" className="input" />
                <input name="destState" maxLength={2} placeholder="Dest state (IN)" required className="input" />
                <input name="destCity" placeholder="Dest city (optional)" className="input" />
                <NumField label="Accept floor" name="acceptFloorRpm" step="0.05" value={settings.acceptFloorRpm} />
                <NumField label="Counter floor" name="counterFloorRpm" step="0.05" value={settings.counterFloorRpm} />
                <NumField label="Counter rate" name="counterRate" step="0.05" value={settings.counterRate} />
                <div className="flex items-end">
                  <SubmitButton variant="primary" pendingLabel="Adding…">
                    Add lane
                  </SubmitButton>
                </div>
              </form>
            </details>
          </Section>
        </div>
      )}

      {/* ── FLEET ───────────────────────────────────────────────────────────── */}
      {tab === "fleet" && (
        <div className="space-y-4">
          <Section
            title="Drivers"
            description="Pay type drives the settlement split. Removing a driver with any loads/settlements archives them (history kept, dropped from active P&L) rather than deleting."
          >
            <ul className="divide-y divide-slate-100">
              {drivers.map((d) => (
                <li key={d.id} className="py-2">
                  <details>
                    <summary className="flex cursor-pointer items-center justify-between">
                      <span className="text-sm font-medium text-slate-900">
                        {d.name}{" "}
                        <span className="font-normal text-slate-500">
                          · {PAY_TYPES[d.payType as keyof typeof PAY_TYPES]?.label} · {d.driverSplitPct}%
                        </span>
                        {!d.active && (
                          <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-500">
                            Former driver
                          </span>
                        )}
                      </span>
                    </summary>
                    <form action={A.updateDriver} className="mt-3 grid gap-3 sm:grid-cols-3">
                      <input type="hidden" name="driverId" value={d.id} />
                      <TextField label="Name" name="name" value={d.name} />
                      <div>
                        <label className="label">Pay type</label>
                        <select name="payType" defaultValue={d.payType} className="input">
                          {Object.entries(PAY_TYPES).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <NumField label="Driver split %" name="driverSplitPct" step="1" value={d.driverSplitPct} />
                      <TextField label="Home city" name="homeCity" value={d.homeCity ?? ""} />
                      <TextField label="Home state" name="homeState" value={d.homeState ?? ""} />
                      <TextField label="Phone" name="phone" value={d.phone ?? ""} />
                      <DateField label="CDL expires" name="cdlExpiresAt" value={isoDate(d.cdlExpiresAt)} />
                      <DateField label="Med card expires" name="medCardExpiresAt" value={isoDate(d.medCardExpiresAt)} />
                      <label className="flex items-center gap-2 self-end text-sm text-slate-700">
                        <input type="checkbox" name="active" defaultChecked={d.active} /> Active
                      </label>
                      <div className="flex items-center gap-3 sm:col-span-3">
                        <SubmitButton variant="secondary" pendingLabel="Saving…">
                          Save driver
                        </SubmitButton>
                        <Link href={`/drivers/${d.id}`} className="text-xs font-medium text-brand-700 hover:underline">
                          View work history
                        </Link>
                        <button formAction={A.deleteDriver} className="ml-auto text-xs text-slate-400 hover:text-decline-600">
                          Remove / archive
                        </button>
                      </div>
                    </form>
                  </details>
                </li>
              ))}
            </ul>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-medium text-brand-700">
                <Plus className="mr-1 inline h-4 w-4" /> Add driver
              </summary>
              <form action={A.addDriver} className="mt-3 grid gap-3 sm:grid-cols-3">
                <TextField label="Name *" name="name" required />
                <div>
                  <label className="label">Pay type</label>
                  <select name="payType" defaultValue="OWNER_OP_80_20" className="input">
                    {Object.entries(PAY_TYPES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
                <NumField label="Split % (blank = default)" name="driverSplitPct" step="1" />
                <TextField label="Home city" name="homeCity" />
                <TextField label="Home state" name="homeState" />
                <TextField label="Phone" name="phone" />
                <div className="sm:col-span-3">
                  <SubmitButton variant="primary" pendingLabel="Adding…">
                    Add driver
                  </SubmitButton>
                </div>
              </form>
            </details>
          </Section>

          <Section title="Trucks" description="Cost inputs power the per-truck P&L.">
            <ul className="divide-y divide-slate-100">
              {trucks.map((t) => (
                <li key={t.id} className="py-2">
                  <details>
                    <summary className="flex cursor-pointer items-center justify-between">
                      <span className="text-sm font-medium text-slate-900">
                        Unit {t.unitNumber}{" "}
                        <span className="font-normal text-slate-500">
                          · {EQUIPMENT_TYPES[t.equipmentType as keyof typeof EQUIPMENT_TYPES]} ·{" "}
                          {t.assignedDriver?.name ?? "no driver"}
                        </span>
                      </span>
                    </summary>
                    <form action={A.updateTruck} className="mt-3 grid gap-3 sm:grid-cols-3">
                      <input type="hidden" name="truckId" value={t.id} />
                      <TextField label="Label" name="label" value={t.label ?? ""} />
                      <div>
                        <label className="label">Equipment</label>
                        <select name="equipmentType" defaultValue={t.equipmentType} className="input">
                          {Object.entries(EQUIPMENT_TYPES).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="label">Driver</label>
                        <select name="assignedDriverId" defaultValue={t.assignedDriverId ?? ""} className="input">
                          <option value="">— none —</option>
                          {drivers.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <TextField label="Make" name="make" value={t.make ?? ""} />
                      <TextField label="Model" name="model" value={t.model ?? ""} />
                      <NumField label="Year" name="year" step="1" value={t.year ?? undefined} />
                      <NumField label="Financing/mo ($)" name="monthlyFinancing" step="1" value={t.monthlyFinancing} />
                      <NumField label="Fixed/mo ($)" name="fixedMonthlyCost" step="1" value={t.fixedMonthlyCost} />
                      <NumField label="Cost/mile ($)" name="costPerMile" step="0.01" value={t.costPerMile} />
                      <TextField label="Home city" name="homeCity" value={t.homeCity ?? ""} />
                      <TextField label="Home state" name="homeState" value={t.homeState ?? ""} />
                      <label className="flex items-center gap-2 self-end text-sm text-slate-700">
                        <input type="checkbox" name="active" defaultChecked={t.active} /> Active
                      </label>
                      <div className="flex items-center gap-3 sm:col-span-3">
                        <SubmitButton variant="secondary" pendingLabel="Saving…">
                          Save truck
                        </SubmitButton>
                        <button formAction={A.deleteTruck} className="text-xs text-slate-400 hover:text-decline-600">
                          Remove
                        </button>
                      </div>
                    </form>
                  </details>
                </li>
              ))}
            </ul>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-medium text-brand-700">
                <Plus className="mr-1 inline h-4 w-4" /> Add truck
              </summary>
              <form action={A.addTruck} className="mt-3 grid gap-3 sm:grid-cols-3">
                <TextField label="Unit number *" name="unitNumber" required />
                <div>
                  <label className="label">Equipment</label>
                  <select name="equipmentType" defaultValue="DRY_VAN" className="input">
                    {Object.entries(EQUIPMENT_TYPES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Driver</label>
                  <select name="assignedDriverId" defaultValue="" className="input">
                    <option value="">— none —</option>
                    {drivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <NumField label="Financing/mo ($)" name="monthlyFinancing" step="1" value={2200} />
                <NumField label="Fixed/mo ($)" name="fixedMonthlyCost" step="1" value={1450} />
                <NumField label="Cost/mile ($)" name="costPerMile" step="0.01" value={0.68} />
                <div className="sm:col-span-3">
                  <SubmitButton variant="primary" pendingLabel="Adding…">
                    Add truck
                  </SubmitButton>
                </div>
              </form>
            </details>
          </Section>
        </div>
      )}

      {/* ── COMPANY ─────────────────────────────────────────────────────────── */}
      {tab === "company" && (
        <Section title="Company profile" description="Used on public pages, invoices, and settlements.">
          <form action={A.updateCompanyProfile} className="grid gap-3 sm:grid-cols-3">
            <TextField label="Legal name" name="legalName" value={company?.legalName ?? ""} />
            <TextField label="DBA" name="dba" value={company?.dba ?? ""} />
            <TextField label="Safety rating" name="safetyRating" value={company?.safetyRating ?? ""} />
            <TextField label="MC number" name="mcNumber" value={company?.mcNumber ?? ""} />
            <TextField label="DOT number" name="dotNumber" value={company?.dotNumber ?? ""} />
            <TextField label="Phone" name="phone" value={company?.phone ?? ""} />
            <TextField label="Email" name="email" value={company?.email ?? ""} />
            <TextField label="Address" name="addressLine1" value={company?.addressLine1 ?? ""} />
            <TextField label="City" name="city" value={company?.city ?? ""} />
            <TextField label="State" name="state" value={company?.state ?? ""} />
            <TextField label="ZIP" name="zip" value={company?.zip ?? ""} />
            <TextField label="Insurance carrier" name="insuranceCarrier" value={company?.insuranceCarrier ?? ""} />
            <TextField label="Policy #" name="insurancePolicyNo" value={company?.insurancePolicyNo ?? ""} />
            <NumField label="Cargo coverage ($)" name="cargoCoverage" step="1000" value={company?.cargoCoverage ?? undefined} />
            <NumField label="Liability coverage ($)" name="liabilityCoverage" step="1000" value={company?.liabilityCoverage ?? undefined} />
            <DateField label="Insurance expires" name="insuranceExpiresAt" value={isoDate(company?.insuranceExpiresAt)} />
            <div className="sm:col-span-3">
              <SubmitButton variant="primary" pendingLabel="Saving…">
                Save company profile
              </SubmitButton>
            </div>
          </form>
        </Section>
      )}

      {/* ── NOTIFICATIONS ───────────────────────────────────────────────────── */}
      {tab === "notifications" && (
        <Section title="Notification preferences" description="On-screen always works. Email/SMS send when keys are present in .env.">
          <div className="mb-4 grid gap-2 sm:grid-cols-3">
            <Integration label="Email (Resend)" on={channels.email} />
            <Integration label="SMS (Twilio)" on={channels.sms} />
            <Integration label="Mileage (Google/PC*MILER)" on={isAutoMileageAvailable()} />
            <Integration label="FMCSA authority" on={isFmcsaConfigured()} />
            <Integration label="Rate-con auto-fill (Claude)" on={isAutoExtractAvailable()} />
          </div>
          <form action={A.updateNotificationPrefs} className="grid gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="emailEnabled" defaultChecked={company?.emailEnabled} /> Email notifications
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="smsEnabled" defaultChecked={company?.smsEnabled} /> SMS notifications
            </label>
            <TextField label="Notify email" name="notifyEmail" value={company?.notifyEmail ?? ""} />
            <TextField label="Notify phone" name="notifyPhone" value={company?.notifyPhone ?? ""} />
            <div className="sm:col-span-2">
              <SubmitButton variant="primary" pendingLabel="Saving…">
                Save preferences
              </SubmitButton>
            </div>
          </form>
          <p className="mt-3 text-xs text-slate-400">
            API keys are set in <code>.env</code> (RESEND_API_KEY, TWILIO_*, GOOGLE_MAPS_API_KEY,
            FMCSA_WEBKEY) — never entered through the browser.
          </p>
        </Section>
      )}
    </>
  );
}

function TextField({ label, name, value, required }: { label: string; name: string; value?: string; required?: boolean }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input name={name} defaultValue={value} required={required} className="input" />
    </div>
  );
}
function NumField({ label, name, value, step }: { label: string; name: string; value?: number; step?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input name={name} type="number" step={step} defaultValue={value} className="input" />
    </div>
  );
}
function DateField({ label, name, value }: { label: string; name: string; value?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input name={name} type="date" defaultValue={value} className="input" />
    </div>
  );
}
function Integration({ label, on }: { label: string; on: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm">
      <span className="text-slate-700">{label}</span>
      <span className={`badge ${on ? "bg-accept-50 text-accept-700" : "bg-slate-100 text-slate-500"}`}>
        {on ? "Connected" : "Fallback"}
      </span>
    </div>
  );
}
