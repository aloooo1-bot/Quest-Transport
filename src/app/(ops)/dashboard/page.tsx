import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { getPricingSettings } from "@/lib/pricing";
import { loadFleetCapacity } from "@/lib/capacity";
import { triageQuote, triageRank } from "@/lib/dashboard";
import { isAutoMileageAvailable } from "@/lib/mileage";
import { PageHeader, Stat, EmptyState, InfoBanner } from "@/components/ui";
import { lane, shortDate } from "@/lib/format";
import { CapacityPanel, type CapacityTruck } from "./CapacityPanel";
import { QuoteTriageCard, type TriageCardData } from "./QuoteTriageCard";
import { EQUIPMENT_TYPES } from "@/lib/constants";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [settings, quotes, fleet] = await Promise.all([
    getPricingSettings(),
    prisma.quote.findMany({ where: { status: "NEW" }, orderBy: { createdAt: "desc" } }),
    loadFleetCapacity(),
  ]);

  const triaged = await Promise.all(
    quotes.map(async (q) => ({ quote: q, triage: await triageQuote(q, fleet, settings) })),
  );

  // Rank: accept-eligible first, then counter, blocked, needs-mileage, decline;
  // within a tier, higher offered RPM first.
  triaged.sort((a, b) => {
    const r = triageRank(a.triage.state) - triageRank(b.triage.state);
    if (r !== 0) return r;
    return (b.triage.offeredRpm ?? 0) - (a.triage.offeredRpm ?? 0);
  });

  const cards: TriageCardData[] = triaged.map(({ quote, triage }) => ({
    quoteId: quote.id,
    brokerCompany: quote.brokerCompany ?? "Unknown broker",
    brokerContact: quote.brokerContact,
    lane: lane(quote.originCity, quote.originState, quote.destCity, quote.destState),
    loadedMiles: quote.loadedMiles,
    tripMiles: quote.tripMiles,
    offeredRate: quote.offeredRate,
    offeredRpm: triage.offeredRpm,
    acceptFloorRpm: triage.acceptFloorRpm,
    counterFloorRpm: triage.counterFloorRpm,
    counterRate: triage.counterRate,
    equipment: EQUIPMENT_TYPES[quote.equipmentType as keyof typeof EQUIPMENT_TYPES] ?? quote.equipmentType,
    weightLbs: quote.weightLbs,
    commodity: quote.commodity,
    pickupWindow: quote.pickupStart ? shortDate(quote.pickupStart) : null,
    deliveryWindow: quote.deliveryStart ? shortDate(quote.deliveryStart) : null,
    state: triage.state,
    reason: triage.reason,
    recommendedCounterTotal: triage.recommendedCounterTotal,
    recommendedCounterRpm: triage.recommendedCounterRpm,
    laneLabel: triage.laneLabel,
    pricingSource: triage.pricingSource,
    dowAdjusted: triage.dowAdjusted,
    mileageSource: quote.mileageSource,
    feasibleTrucks: triage.feasibleTrucks,
  }));

  const count = (s: string) => triaged.filter((t) => t.triage.state === s).length;

  const capacityTrucks: CapacityTruck[] = fleet.trucks.map((t) => ({
    truckId: t.id,
    unit: t.unitNumber,
    equipment: t.equipmentType,
    homeBase: [t.homeCity, t.homeState].filter(Boolean).join(", ") || "—",
    status: t.status as CapacityTruck["status"],
    onLoad: fleet.bookedTruckIds.has(t.id),
    driverName: t.assignedDriver?.name ?? null,
  }));

  return (
    <>
      <PageHeader
        title="Quote triage"
        description="Incoming broker quotes, ranked. Accept, counter, or decline at a glance."
        actions={
          <>
            <Link href="/quotes/new" className="btn-primary">
              <Plus className="h-4 w-4" /> New quote
            </Link>
            <Link href="/loads" className="btn-secondary">
              View active loads
            </Link>
          </>
        }
      />

      {!isAutoMileageAvailable() && (
        <div className="mb-4">
          <InfoBanner tone="amber">
            No mileage provider configured — quotes show <strong>Needs mileage</strong> until you
            enter loaded miles. Add a Google Maps key in Settings to auto-calculate, or enter miles
            inline below.
          </InfoBanner>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Accept-eligible" value={count("ACCEPT_ELIGIBLE")} tone="green" />
        <Stat label="Counter" value={count("COUNTER")} tone="amber" />
        <Stat label="Blocked / not feasible" value={count("NOT_FEASIBLE") + count("NO_CAPACITY")} />
        <Stat label="Decline" value={count("DECLINE")} tone="red" />
      </div>

      <div className="mb-6">
        <CapacityPanel trucks={capacityTrucks} />
      </div>

      <h2 className="mb-3 text-sm font-semibold text-slate-900">
        Incoming quotes ({cards.length})
      </h2>

      {cards.length === 0 ? (
        <EmptyState
          title="No new quotes"
          description="When a broker submits a load on your public quote form, it lands here ranked and ready to triage."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {cards.map((c) => (
            <QuoteTriageCard key={c.quoteId} data={c} />
          ))}
        </div>
      )}
    </>
  );
}
