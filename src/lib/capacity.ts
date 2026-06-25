import { prisma } from "@/lib/db";
import { evaluateHos, type HosResult } from "@/lib/hos";
import type { CapacitySummary } from "@/lib/rate-engine";
import type { Driver, PricingSettings, Truck } from "@prisma/client";

// Ties fleet state (which trucks are free) to HOS feasibility (can a driver run a
// given round trip home today). The dashboard loads the fleet snapshot once, then
// checks each incoming quote against it.

export type TruckWithDriver = Truck & { assignedDriver: Driver | null };

export interface FleetCapacity {
  trucks: TruckWithDriver[];
  /** Truck ids currently committed to an active (ASSIGNED/IN_TRANSIT) load. */
  bookedTruckIds: Set<number>;
}

export interface TruckFeasibility {
  truck: TruckWithDriver;
  /** Free = active, not out of service, not on a load. */
  available: boolean;
  onLoad: boolean;
  outOfService: boolean;
  /** HOS result for this run (only when miles + a driver are known). */
  hos: HosResult | null;
  /** available AND a driver can run it home today. */
  feasible: boolean;
  blockReason?: string;
}

export async function loadFleetCapacity(): Promise<FleetCapacity> {
  const trucks = await prisma.truck.findMany({
    where: { active: true },
    include: { assignedDriver: true },
    orderBy: { unitNumber: "asc" },
  });
  const activeLoads = await prisma.load.findMany({
    where: { status: { in: ["ASSIGNED", "IN_TRANSIT"] } },
    select: { truckId: true },
  });
  const bookedTruckIds = new Set<number>(
    activeLoads.map((l) => l.truckId).filter((id): id is number => id != null),
  );
  return { trucks, bookedTruckIds };
}

/** Per-truck availability ignoring HOS (used for the capacity panel base state). */
export function truckBaseAvailability(fleet: FleetCapacity, truck: TruckWithDriver) {
  const onLoad = fleet.bookedTruckIds.has(truck.id);
  const outOfService = truck.status === "OUT_OF_SERVICE";
  return { onLoad, outOfService, available: !onLoad && !outOfService };
}

/**
 * Evaluate every truck against a specific round trip. Returns per-truck detail
 * plus the {@link CapacitySummary} the rate engine's combineTriage() needs.
 */
export function feasibilityForTrip(
  fleet: FleetCapacity,
  settings: PricingSettings,
  roundTripMiles: number | null,
  appointmentDwellHours?: number | null,
): { perTruck: TruckFeasibility[]; summary: CapacitySummary } {
  const dwell = appointmentDwellHours ?? settings.appointmentDwellHours;

  const perTruck: TruckFeasibility[] = fleet.trucks.map((truck) => {
    const base = truckBaseAvailability(fleet, truck);

    if (!base.available) {
      return {
        truck,
        available: false,
        onLoad: base.onLoad,
        outOfService: base.outOfService,
        hos: null,
        feasible: false,
        blockReason: base.onLoad ? "On a load" : "Out of service",
      };
    }

    if (!truck.assignedDriver) {
      return {
        truck,
        available: true,
        onLoad: false,
        outOfService: false,
        hos: null,
        feasible: false,
        blockReason: "No driver assigned to this truck",
      };
    }

    if (roundTripMiles == null || !(roundTripMiles > 0)) {
      // Can't judge HOS without miles; truck is free but feasibility unknown.
      return {
        truck,
        available: true,
        onLoad: false,
        outOfService: false,
        hos: null,
        feasible: false,
        blockReason: "Mileage needed to check hours",
      };
    }

    const hos = evaluateHos({
      roundTripMiles,
      avgSpeedMph: settings.avgSpeedMph,
      appointmentDwellHours: dwell,
      hoursUsedToday: truck.assignedDriver.hoursUsedToday,
      driveHoursLimit: settings.driveHoursLimit,
      dutyHoursLimit: settings.dutyHoursLimit,
    });

    return {
      truck,
      available: true,
      onLoad: false,
      outOfService: false,
      hos,
      feasible: hos.feasible,
      blockReason: hos.feasible ? undefined : "Not home-feasible today",
    };
  });

  const summary: CapacitySummary = {
    anyTruckAvailable: perTruck.some((t) => t.available),
    anyFeasibleTruck: perTruck.some((t) => t.feasible),
  };

  return { perTruck, summary };
}
