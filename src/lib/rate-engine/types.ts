// Rate engine — pure types. No DB, no Next, no I/O: this module is deliberately
// standalone so the same engine can later power a shipper quote tool and a
// brokerage loads board.

export type Evaluation = "ACCEPT" | "COUNTER" | "DECLINE";

/** The floors actually in force for a given lane + day, after resolving global
 *  settings, lane overrides, and day-of-week adjustments. All values in $/mile. */
export interface EffectivePricing {
  acceptFloorRpm: number;
  counterFloorRpm: number;
  counterRate: number;
  /** Where the base floors came from, for explainability in the UI. */
  source: "GLOBAL" | "LANE";
  laneLabel?: string;
  /** True if a day-of-week adjustment shifted any value. */
  dowAdjusted?: boolean;
}

export interface RateEvaluationInput {
  /** Total dollars the broker offered for the load. */
  offeredRate: number;
  /** Miles used to compute RPM (per the configured rpmBasis). Must be > 0. */
  rpmMiles: number;
  pricing: EffectivePricing;
  /** If true, a sub-counter-floor offer returns a courtesy counter, not a bare no. */
  declineSendsCounter?: boolean;
}

export interface RateEvaluationResult {
  offeredRpm: number;
  evaluation: Evaluation;
  /** The RPM we'd counter at (null when we wouldn't counter). */
  recommendedCounterRpm: number | null;
  /** Total dollars we'd counter at = counterRate * rpmMiles. */
  recommendedCounterTotal: number | null;
  reason: string;
}

/** Final triage state shown on the dashboard — rate evaluation combined with
 *  live capacity + hours-of-service feasibility. */
export type TriageState =
  | "ACCEPT_ELIGIBLE" // rate clears + a truck is free + the run is home-feasible
  | "COUNTER"
  | "DECLINE"
  | "NO_CAPACITY" // rate clears but every truck is already booked / OOS
  | "NOT_FEASIBLE" // rate clears, a truck is free, but no one can run it home today
  | "NEEDS_MILEAGE"; // miles not yet known — can't evaluate the rate

export interface CapacitySummary {
  anyTruckAvailable: boolean;
  anyFeasibleTruck: boolean;
}
