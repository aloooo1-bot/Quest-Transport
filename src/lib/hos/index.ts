// Hours-of-service / home-overnight feasibility.
//
// This is intentionally NOT a state or distance filter. A load qualifies only if
// the assigned driver can complete the round trip AND get home the same day
// within legal hours, given the hours they have already used today.
//
// Built as one clear, swappable function so live hours can later be fed from an
// ELD provider (Motive/Samsara): replace the `hoursUsedToday` input with the
// driver's real remaining clock and the rest stands.

export interface HosInput {
  /** Full round-trip drive miles (loaded out + return/reposition). */
  roundTripMiles: number;
  /** Planning speed for estimating drive time. */
  avgSpeedMph: number;
  /** Time spent at pickup + delivery appointments (on-duty, not driving). */
  appointmentDwellHours: number;
  /** Duty hours the driver has already burned today (the per-driver input). */
  hoursUsedToday: number;
  /** Max driving hours in a duty day (FMCSA default 11). */
  driveHoursLimit: number;
  /** Max on-duty window in a day (FMCSA default 14). */
  dutyHoursLimit: number;
}

export interface HosResult {
  estDriveHours: number;
  /** Drive + appointment dwell. */
  estDutyHours: number;
  /** Duty hours left in the day after what's already used. */
  remainingDutyHours: number;
  feasible: boolean;
  reason: string;
}

export function evaluateHos(input: HosInput): HosResult {
  const {
    roundTripMiles,
    avgSpeedMph,
    appointmentDwellHours,
    hoursUsedToday,
    driveHoursLimit,
    dutyHoursLimit,
  } = input;

  const estDriveHours = avgSpeedMph > 0 ? roundTripMiles / avgSpeedMph : Infinity;
  const estDutyHours = estDriveHours + appointmentDwellHours;
  const remainingDutyHours = Math.max(0, dutyHoursLimit - hoursUsedToday);

  // Two gates: the run's own driving can't exceed the daily drive cap, and the
  // run's full on-duty time must fit inside what's left of the 14-hour window.
  const driveOk = estDriveHours <= driveHoursLimit + 1e-9;
  const dutyOk = estDutyHours <= remainingDutyHours + 1e-9;
  const feasible = driveOk && dutyOk;

  let reason: string;
  if (feasible) {
    reason = `Round trip ≈ ${estDriveHours.toFixed(1)}h driving + ${appointmentDwellHours.toFixed(
      1,
    )}h appointments = ${estDutyHours.toFixed(1)}h on-duty; ${remainingDutyHours.toFixed(
      1,
    )}h left in the day. Home-feasible.`;
  } else if (!driveOk) {
    reason = `Round trip needs ≈ ${estDriveHours.toFixed(
      1,
    )}h driving, over the ${driveHoursLimit}h daily drive limit. Not home-feasible today.`;
  } else {
    reason = `Needs ≈ ${estDutyHours.toFixed(1)}h on-duty but only ${remainingDutyHours.toFixed(
      1,
    )}h remain in the driver's 14-hour window today. Not home-feasible today.`;
  }

  return { estDriveHours, estDutyHours, remainingDutyHours, feasible, reason };
}
