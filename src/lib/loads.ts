import { prisma } from "@/lib/db";
import { rpmMilesFor } from "@/lib/pricing";

// Load-number generation + lifecycle helpers, shared by the dashboard (on accept)
// and Active Loads.

export async function nextLoadNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `Q-${year}-`;
  const count = await prisma.load.count({ where: { loadNumber: { startsWith: prefix } } });
  return `${prefix}${String(count + 1).padStart(4, "0")}`;
}

/** Rate-per-mile for a load given the configured RPM basis. */
export function loadRatePerMile(
  basis: string,
  agreedRate: number,
  loadedMiles: number | null,
  tripMiles: number | null,
): number | null {
  const miles = rpmMilesFor(basis, loadedMiles, tripMiles);
  if (miles == null) return null;
  return Math.round((agreedRate / miles) * 100) / 100;
}
