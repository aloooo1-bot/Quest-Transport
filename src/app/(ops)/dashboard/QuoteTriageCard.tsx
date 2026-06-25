"use client";

import { useState } from "react";
import { Check, X, MessageSquareReply, Ruler, ChevronDown } from "lucide-react";
import { acceptQuote, counterQuote, declineQuote, setQuoteMileage } from "./actions";
import { SubmitButton } from "@/components/SubmitButton";
import { TriageBadge } from "@/components/badges";
import { money, rpm as fmtRpm, miles as fmtMiles } from "@/lib/format";
import type { TriageState } from "@/lib/rate-engine";
import { cn } from "@/lib/cn";

export interface TriageCardData {
  quoteId: number;
  brokerCompany: string;
  brokerContact: string | null;
  lane: string;
  loadedMiles: number | null;
  tripMiles: number | null;
  offeredRate: number;
  offeredRpm: number | null;
  acceptFloorRpm: number;
  counterFloorRpm: number;
  counterRate: number;
  equipment: string;
  weightLbs: number | null;
  commodity: string | null;
  pickupWindow: string | null;
  deliveryWindow: string | null;
  state: TriageState;
  reason: string;
  recommendedCounterTotal: number | null;
  recommendedCounterRpm: number | null;
  laneLabel?: string;
  pricingSource: "GLOBAL" | "LANE";
  dowAdjusted: boolean;
  mileageSource: string;
  feasibleTrucks: { truckId: number; unit: string; driverName: string; remainingDutyHours: number }[];
}

const BORDER: Record<TriageState, string> = {
  ACCEPT_ELIGIBLE: "border-l-accept-500",
  COUNTER: "border-l-counter-500",
  DECLINE: "border-l-decline-500",
  NO_CAPACITY: "border-l-purple-500",
  NOT_FEASIBLE: "border-l-purple-500",
  NEEDS_MILEAGE: "border-l-slate-400",
};

export function QuoteTriageCard({ data }: { data: TriageCardData }) {
  const [panel, setPanel] = useState<"none" | "accept" | "counter">("none");

  const canAccept = data.state === "ACCEPT_ELIGIBLE" && data.feasibleTrucks.length > 0;
  const suggestedCounter =
    data.recommendedCounterTotal ??
    (data.tripMiles ? Math.round(data.counterRate * data.tripMiles) : data.offeredRate);

  const rpmTone =
    data.offeredRpm == null
      ? "text-slate-500"
      : data.offeredRpm >= data.acceptFloorRpm
        ? "text-accept-600"
        : data.offeredRpm >= data.counterFloorRpm
          ? "text-counter-600"
          : "text-decline-600";

  return (
    <div className={cn("card border-l-4 p-4", BORDER[data.state])}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900">{data.lane}</p>
          <p className="truncate text-xs text-slate-500">
            {data.brokerCompany}
            {data.laneLabel && (
              <span className="ml-2 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-medium text-brand-700">
                {data.laneLabel}
              </span>
            )}
            {data.dowAdjusted && (
              <span className="ml-1 rounded bg-counter-50 px-1.5 py-0.5 text-[10px] font-medium text-counter-700">
                day-rate
              </span>
            )}
          </p>
        </div>
        <TriageBadge state={data.state} />
      </div>

      {/* Stats */}
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        <Stat label="Miles (round trip)" value={fmtMiles(data.tripMiles)} />
        <Stat label="Offered" value={money(data.offeredRate)} />
        <Stat
          label="Offered $/mi"
          value={<span className={rpmTone}>{data.offeredRpm == null ? "—" : fmtRpm(data.offeredRpm)}</span>}
          sub={`floor ${fmtRpm(data.acceptFloorRpm)}`}
        />
        <Stat
          label="Equip / weight"
          value={data.equipment.replace("_", " ")}
          sub={data.weightLbs ? `${data.weightLbs.toLocaleString()} lbs` : undefined}
        />
      </div>

      {(data.pickupWindow || data.deliveryWindow) && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
          {data.pickupWindow && <span>📦 Pickup {data.pickupWindow}</span>}
          {data.deliveryWindow && <span>🏁 Deliver {data.deliveryWindow}</span>}
          {data.commodity && <span>· {data.commodity}</span>}
        </div>
      )}

      <p className="mt-2 text-xs text-slate-500">{data.reason}</p>

      {/* Needs mileage: inline manual entry (zero-key fallback) */}
      {data.state === "NEEDS_MILEAGE" && (
        <form action={setQuoteMileage} className="mt-3 flex items-end gap-2">
          <input type="hidden" name="quoteId" value={data.quoteId} />
          <div className="flex-1">
            <label className="text-xs font-medium text-slate-600">Loaded miles (one-way)</label>
            <input
              name="loadedMiles"
              type="number"
              min="1"
              required
              className="input mt-0.5 py-1.5"
              placeholder="e.g. 95"
            />
          </div>
          <SubmitButton variant="primary" className="py-1.5" pendingLabel="…">
            <Ruler className="h-4 w-4" /> Evaluate
          </SubmitButton>
        </form>
      )}

      {/* Action buttons */}
      {data.state !== "NEEDS_MILEAGE" && (
        <div className="mt-4 flex flex-wrap gap-2">
          {canAccept && (
            <button
              onClick={() => setPanel(panel === "accept" ? "none" : "accept")}
              className="btn-accept"
            >
              <Check className="h-4 w-4" /> Accept
              <ChevronDown className="h-3 w-3" />
            </button>
          )}
          <button
            onClick={() => setPanel(panel === "counter" ? "none" : "counter")}
            className="btn-counter"
          >
            <MessageSquareReply className="h-4 w-4" /> Counter
            <ChevronDown className="h-3 w-3" />
          </button>
          <form action={declineQuote}>
            <input type="hidden" name="quoteId" value={data.quoteId} />
            <SubmitButton variant="decline" pendingLabel="…">
              <X className="h-4 w-4" /> Decline
            </SubmitButton>
          </form>
        </div>
      )}

      {/* Accept panel — pick a feasible truck and confirm */}
      {panel === "accept" && canAccept && (
        <form action={acceptQuote} className="mt-3 rounded-lg bg-accept-50 p-3">
          <input type="hidden" name="quoteId" value={data.quoteId} />
          <label className="text-xs font-semibold text-accept-700">
            Assign to a home-feasible truck
          </label>
          <div className="mt-1 flex flex-col gap-2 sm:flex-row">
            <select name="truckId" className="input flex-1" defaultValue={data.feasibleTrucks[0]?.truckId}>
              {data.feasibleTrucks.map((t) => (
                <option key={t.truckId} value={t.truckId}>
                  Unit {t.unit} — {t.driverName} ({t.remainingDutyHours.toFixed(1)}h left)
                </option>
              ))}
            </select>
            <SubmitButton variant="accept" pendingLabel="Booking…">
              <Check className="h-4 w-4" /> Confirm &amp; book
            </SubmitButton>
          </div>
          <p className="mt-1 text-[11px] text-accept-700/80">
            You confirm every load — nothing is auto-booked.
          </p>
        </form>
      )}

      {/* Counter panel — editable rate, prefilled with your counter */}
      {panel === "counter" && (
        <form action={counterQuote} className="mt-3 rounded-lg bg-counter-50 p-3">
          <input type="hidden" name="quoteId" value={data.quoteId} />
          <label className="text-xs font-semibold text-counter-700">Counter at (total $)</label>
          <div className="mt-1 flex flex-col gap-2 sm:flex-row">
            <input
              name="counterRate"
              type="number"
              min="1"
              defaultValue={suggestedCounter}
              className="input flex-1"
            />
            <SubmitButton variant="counter" pendingLabel="Sending…">
              <MessageSquareReply className="h-4 w-4" /> Send counter
            </SubmitButton>
          </div>
          <p className="mt-1 text-[11px] text-counter-700/80">
            Prefilled at your counter rate{data.tripMiles ? ` (${fmtRpm(data.counterRate)})` : ""}. Edit before sending.
          </p>
        </form>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-slate-400">{label}</p>
      <p className="text-sm font-semibold text-slate-900">{value}</p>
      {sub && <p className="text-[11px] text-slate-400">{sub}</p>}
    </div>
  );
}
