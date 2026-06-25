import type { MileageProvider, DistanceQuery } from "./types";

/**
 * PC*MILER placeholder — the seam for truck-accurate, routing-legal miles.
 *
 * When you license PC*MILER (or ALK/Trimble Maps), implement getLoadedMiles
 * against their Route Reports / Distance API here, set PCMILER_API_KEY, and this
 * provider will be preferred automatically (see mileage/index.ts). Truck miles
 * differ meaningfully from car miles (HazMat, height/weight routing, no
 * residential cut-throughs), so this is the upgrade path for billing-grade miles.
 */
export const pcmilerProvider: MileageProvider = {
  name: "PCMILER",

  isConfigured() {
    return !!process.env.PCMILER_API_KEY;
  },

  async getLoadedMiles(_query: DistanceQuery): Promise<number | null> {
    // Not yet implemented — returns null so the resolver falls through to Google
    // or manual entry. Wire up the real call here when licensed.
    return null;
  },
};
