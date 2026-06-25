export type MileageSource = "GOOGLE" | "MANUAL" | "PCMILER" | "NONE";

export interface DistanceQuery {
  /** Free-form origin, e.g. "Chicago, IL" or "60601". */
  origin: string;
  destination: string;
}

export interface DistanceResult {
  /** Loaded one-way miles (origin → destination). */
  loadedMiles: number;
  source: MileageSource;
}

/**
 * The seam for swapping mileage providers. Today: Google Distance Matrix or
 * manual entry. Tomorrow: PC*MILER for truck-accurate, routing-legal miles —
 * implement {@link MileageProvider} and register it in mileage/index.ts; nothing
 * else changes.
 */
export interface MileageProvider {
  name: MileageSource;
  /** True when the provider has the credentials/config it needs to run. */
  isConfigured(): boolean;
  /** Returns loaded one-way miles, or null if it can't answer (caller falls back). */
  getLoadedMiles(query: DistanceQuery): Promise<number | null>;
}
