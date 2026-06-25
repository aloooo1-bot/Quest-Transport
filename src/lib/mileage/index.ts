import type { DistanceResult, MileageProvider } from "./types";
import { googleProvider } from "./google";
import { pcmilerProvider } from "./pcmiler";

export * from "./types";

// Provider preference order. PC*MILER (truck-accurate) wins when configured,
// then Google, else nothing → caller uses manual entry.
const PROVIDERS: MileageProvider[] = [pcmilerProvider, googleProvider];

/** The provider that will actually be used, or null if none is configured. */
export function activeMileageProvider(): MileageProvider | null {
  return PROVIDERS.find((p) => p.isConfigured()) ?? null;
}

export function isAutoMileageAvailable(): boolean {
  return activeMileageProvider() !== null;
}

/**
 * Look up loaded one-way miles for a lane. Returns null when no provider is
 * configured or the lookup fails — the UI then prompts for manual entry. This is
 * the only function pages should call to fetch miles.
 */
export async function lookupLoadedMiles(
  origin: string,
  destination: string,
): Promise<DistanceResult | null> {
  const provider = activeMileageProvider();
  if (!provider) return null;
  const miles = await provider.getLoadedMiles({ origin, destination });
  if (miles === null || !(miles > 0)) return null;
  return { loadedMiles: miles, source: provider.name };
}

/**
 * Convert loaded one-way miles to full round-trip miles for HOS + (optionally)
 * RPM. Same-day regional work is there-and-back; repositionFactor models typical
 * deadhead on the return (1.0 = symmetric).
 */
export function roundTripMiles(loadedOneWayMiles: number, repositionFactor = 1.0): number {
  return loadedOneWayMiles + loadedOneWayMiles * repositionFactor;
}
