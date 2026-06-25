import { prisma } from "@/lib/db";
import type { EffectivePricing } from "@/lib/rate-engine";
import type { PricingSettings } from "@prisma/client";

// DB-aware bridge between stored pricing config and the pure rate engine.
// Resolves which floors are actually in force for a given lane + pickup day:
//   global PricingSettings  ->  most-specific active LaneRule  ->  day-of-week shift

/** Load the singleton pricing settings, creating defaults if the row is missing. */
export async function getPricingSettings(): Promise<PricingSettings> {
  const existing = await prisma.pricingSettings.findUnique({ where: { id: 1 } });
  if (existing) return existing;
  return prisma.pricingSettings.create({ data: { id: 1 } });
}

export interface ResolvePricingInput {
  originState: string;
  originCity?: string | null;
  destState: string;
  destCity?: string | null;
  pickupDate?: Date | null;
}

export async function resolveEffectivePricing(
  input: ResolvePricingInput,
): Promise<{ pricing: EffectivePricing; settings: PricingSettings }> {
  const settings = await getPricingSettings();

  // 1) Base floors: global, unless a lane rule matches.
  const laneRules = await prisma.laneRule.findMany({
    where: {
      active: true,
      originState: input.originState.toUpperCase(),
      destState: input.destState.toUpperCase(),
    },
  });

  let base = {
    acceptFloorRpm: settings.acceptFloorRpm,
    counterFloorRpm: settings.counterFloorRpm,
    counterRate: settings.counterRate,
    source: "GLOBAL" as "GLOBAL" | "LANE",
    laneLabel: undefined as string | undefined,
  };

  if (laneRules.length) {
    // Most specific wins: city matches score higher, then explicit priority.
    const scored = laneRules
      .map((r) => ({
        r,
        score:
          (cityMatches(r.originCity, input.originCity) ? 2 : 0) +
          (cityMatches(r.destCity, input.destCity) ? 2 : 0) +
          r.priority,
        // Disqualify a rule that names a city which does NOT match the lane.
        eligible:
          cityCompatible(r.originCity, input.originCity) &&
          cityCompatible(r.destCity, input.destCity),
      }))
      .filter((x) => x.eligible)
      .sort((a, b) => b.score - a.score);

    if (scored.length) {
      const best = scored[0].r;
      base = {
        acceptFloorRpm: best.acceptFloorRpm,
        counterFloorRpm: best.counterFloorRpm,
        counterRate: best.counterRate,
        source: "LANE",
        laneLabel: best.label ?? `${best.originState}→${best.destState}`,
      };
    }
  }

  // 2) Day-of-week adjustment based on the pickup day.
  let dowAdjusted = false;
  if (input.pickupDate) {
    const dow = input.pickupDate.getDay();
    const adj = await prisma.dowAdjustment.findUnique({
      where: { settingsId_dayOfWeek: { settingsId: 1, dayOfWeek: dow } },
    });
    if (adj && (adj.acceptAdjustmentRpm || adj.counterFloorAdjRpm || adj.counterRateAdjRpm)) {
      base.acceptFloorRpm = round2(base.acceptFloorRpm + adj.acceptAdjustmentRpm);
      base.counterFloorRpm = round2(base.counterFloorRpm + adj.counterFloorAdjRpm);
      base.counterRate = round2(base.counterRate + adj.counterRateAdjRpm);
      dowAdjusted = true;
    }
  }

  return {
    pricing: { ...base, dowAdjusted },
    settings,
  };
}

/**
 * Pick the miles used for the RPM calculation per the configured basis.
 * ROUND_TRIP → all-in (loaded out + return); LOADED → loaded one-way.
 */
export function rpmMilesFor(
  basis: string,
  loadedMiles: number | null | undefined,
  tripMiles: number | null | undefined,
): number | null {
  if (basis === "LOADED") return loadedMiles && loadedMiles > 0 ? loadedMiles : null;
  return tripMiles && tripMiles > 0 ? tripMiles : null;
}

function cityMatches(ruleCity: string | null, laneCity: string | null | undefined): boolean {
  if (!ruleCity || !laneCity) return false;
  return ruleCity.trim().toLowerCase() === laneCity.trim().toLowerCase();
}

// A rule with no city constraint is always compatible; a rule that names a city
// is only compatible if the lane's city matches it.
function cityCompatible(ruleCity: string | null, laneCity: string | null | undefined): boolean {
  if (!ruleCity) return true;
  return cityMatches(ruleCity, laneCity);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
