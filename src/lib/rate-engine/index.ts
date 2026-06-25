import type {
  RateEvaluationInput,
  RateEvaluationResult,
  CapacitySummary,
  TriageState,
} from "./types";

export * from "./types";

/**
 * Core rate evaluation — the single source of truth for how an offered rate is
 * judged against our floors. Pure and side-effect-free.
 *
 *   offered_rpm = offered_rate / rpm_miles
 *   offered_rpm >= accept_floor   -> ACCEPT (rate dimension)
 *   offered_rpm >= counter_floor  -> COUNTER at our configured counter rate
 *   otherwise                     -> DECLINE (or COUNTER if declineSendsCounter)
 *
 * Capacity and hours-of-service are evaluated separately and combined via
 * {@link combineTriage} so this engine can be reused anywhere (quoting tools,
 * brokerage board) without dragging fleet state along.
 */
export function evaluateRate(input: RateEvaluationInput): RateEvaluationResult {
  const { offeredRate, rpmMiles, pricing, declineSendsCounter } = input;

  if (!(rpmMiles > 0)) {
    throw new Error("evaluateRate requires rpmMiles > 0 (look up or enter mileage first)");
  }

  const offeredRpm = offeredRate / rpmMiles;
  const counterTotal = round2(pricing.counterRate * rpmMiles);

  if (offeredRpm >= pricing.acceptFloorRpm) {
    return {
      offeredRpm,
      evaluation: "ACCEPT",
      recommendedCounterRpm: null,
      recommendedCounterTotal: null,
      reason: `Offered ${fmt(offeredRpm)}/mi meets your accept floor of ${fmt(
        pricing.acceptFloorRpm,
      )}/mi.`,
    };
  }

  if (offeredRpm >= pricing.counterFloorRpm) {
    return {
      offeredRpm,
      evaluation: "COUNTER",
      recommendedCounterRpm: pricing.counterRate,
      recommendedCounterTotal: counterTotal,
      reason: `Offered ${fmt(offeredRpm)}/mi is below your accept floor (${fmt(
        pricing.acceptFloorRpm,
      )}/mi) but above your counter floor (${fmt(
        pricing.counterFloorRpm,
      )}/mi). Counter at ${fmt(pricing.counterRate)}/mi.`,
    };
  }

  // Below the counter floor.
  if (declineSendsCounter) {
    return {
      offeredRpm,
      evaluation: "COUNTER",
      recommendedCounterRpm: pricing.counterRate,
      recommendedCounterTotal: counterTotal,
      reason: `Offered ${fmt(offeredRpm)}/mi is below your counter floor (${fmt(
        pricing.counterFloorRpm,
      )}/mi). Sending a courtesy counter at ${fmt(pricing.counterRate)}/mi.`,
    };
  }

  return {
    offeredRpm,
    evaluation: "DECLINE",
    recommendedCounterRpm: null,
    recommendedCounterTotal: null,
    reason: `Offered ${fmt(offeredRpm)}/mi is below your counter floor of ${fmt(
      pricing.counterFloorRpm,
    )}/mi.`,
  };
}

/**
 * Combine the rate decision with live capacity + HOS feasibility into the final
 * dashboard triage state. Enforces the hard rule: a load is never ACCEPT_ELIGIBLE
 * unless a truck is genuinely free AND the round trip is home-feasible today.
 */
export function combineTriage(
  rate: RateEvaluationResult,
  capacity: CapacitySummary,
): { state: TriageState; reason: string } {
  if (rate.evaluation === "ACCEPT") {
    if (!capacity.anyTruckAvailable) {
      return {
        state: "NO_CAPACITY",
        reason: `${rate.reason} But every truck is currently booked or out of service — not acceptable until capacity frees up.`,
      };
    }
    if (!capacity.anyFeasibleTruck) {
      return {
        state: "NOT_FEASIBLE",
        reason: `${rate.reason} But no available driver can complete this round trip and get home within legal hours today.`,
      };
    }
    return { state: "ACCEPT_ELIGIBLE", reason: rate.reason };
  }

  if (rate.evaluation === "COUNTER") return { state: "COUNTER", reason: rate.reason };
  return { state: "DECLINE", reason: rate.reason };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function fmt(n: number): string {
  return `$${n.toFixed(2)}`;
}
