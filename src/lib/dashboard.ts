import { resolveEffectivePricing, rpmMilesFor } from "@/lib/pricing";
import { evaluateRate, combineTriage, type TriageState } from "@/lib/rate-engine";
import { feasibilityForTrip, type FleetCapacity, type TruckFeasibility } from "@/lib/capacity";
import type { PricingSettings, Quote } from "@prisma/client";

// Per-quote triage: combines the rate engine with live capacity + HOS to produce
// the dashboard state, the per-truck feasibility breakdown, and the list of
// trucks the owner can actually accept onto.

export interface QuoteTriage {
  state: TriageState;
  reason: string;
  offeredRpm: number | null;
  acceptFloorRpm: number;
  counterFloorRpm: number;
  counterRate: number;
  recommendedCounterTotal: number | null;
  recommendedCounterRpm: number | null;
  pricingSource: "GLOBAL" | "LANE";
  laneLabel?: string;
  dowAdjusted: boolean;
  perTruck: TruckFeasibility[];
  feasibleTrucks: { truckId: number; unit: string; driverName: string; remainingDutyHours: number }[];
}

// Sort priority for ranking the triage list (lower = higher on the board).
const STATE_RANK: Record<TriageState, number> = {
  ACCEPT_ELIGIBLE: 0,
  COUNTER: 1,
  NOT_FEASIBLE: 2,
  NO_CAPACITY: 3,
  NEEDS_MILEAGE: 4,
  DECLINE: 5,
};

export async function triageQuote(
  quote: Quote,
  fleet: FleetCapacity,
  settings: PricingSettings,
): Promise<QuoteTriage> {
  const { pricing } = await resolveEffectivePricing({
    originState: quote.originState,
    originCity: quote.originCity,
    destState: quote.destState,
    destCity: quote.destCity,
    pickupDate: quote.pickupStart,
  });

  const rpmMiles = rpmMilesFor(settings.rpmBasis, quote.loadedMiles, quote.tripMiles);

  // Per-truck feasibility (works even without miles — just flags "mileage needed").
  const { perTruck, summary } = feasibilityForTrip(
    fleet,
    settings,
    quote.tripMiles,
    settings.appointmentDwellHours,
  );
  const feasibleTrucks = perTruck
    .filter((t) => t.feasible && t.truck.assignedDriver)
    .map((t) => ({
      truckId: t.truck.id,
      unit: t.truck.unitNumber,
      driverName: t.truck.assignedDriver!.name,
      remainingDutyHours: t.hos?.remainingDutyHours ?? 0,
    }));

  const baseFields = {
    acceptFloorRpm: pricing.acceptFloorRpm,
    counterFloorRpm: pricing.counterFloorRpm,
    counterRate: pricing.counterRate,
    pricingSource: pricing.source,
    laneLabel: pricing.laneLabel,
    dowAdjusted: !!pricing.dowAdjusted,
    perTruck,
    feasibleTrucks,
  };

  if (rpmMiles == null) {
    return {
      ...baseFields,
      state: "NEEDS_MILEAGE",
      reason: "Enter the loaded miles for this lane to evaluate the rate.",
      offeredRpm: null,
      recommendedCounterTotal: null,
      recommendedCounterRpm: null,
    };
  }

  const rate = evaluateRate({
    offeredRate: quote.offeredRate,
    rpmMiles,
    pricing,
    declineSendsCounter: settings.declineSendsCounter,
  });
  const combined = combineTriage(rate, summary);

  return {
    ...baseFields,
    state: combined.state,
    reason: combined.reason,
    offeredRpm: Math.round(rate.offeredRpm * 100) / 100,
    recommendedCounterTotal: rate.recommendedCounterTotal,
    recommendedCounterRpm: rate.recommendedCounterRpm,
  };
}

export function triageRank(state: TriageState): number {
  return STATE_RANK[state];
}
