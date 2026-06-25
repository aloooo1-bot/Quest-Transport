import type { MileageProvider, DistanceQuery } from "./types";

const METERS_PER_MILE = 1609.344;

/** Google Maps Distance Matrix provider. Used when GOOGLE_MAPS_API_KEY is set. */
export const googleProvider: MileageProvider = {
  name: "GOOGLE",

  isConfigured() {
    return !!process.env.GOOGLE_MAPS_API_KEY;
  },

  async getLoadedMiles(query: DistanceQuery): Promise<number | null> {
    const key = process.env.GOOGLE_MAPS_API_KEY;
    if (!key) return null;

    const url = new URL("https://maps.googleapis.com/maps/api/distancematrix/json");
    url.searchParams.set("origins", query.origin);
    url.searchParams.set("destinations", query.destination);
    url.searchParams.set("units", "imperial");
    url.searchParams.set("key", key);

    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return null;
      const data = (await res.json()) as GoogleDistanceMatrixResponse;
      const element = data.rows?.[0]?.elements?.[0];
      if (!element || element.status !== "OK" || !element.distance) return null;
      return element.distance.value / METERS_PER_MILE;
    } catch {
      // Network/parse failure — let the caller fall back to manual entry.
      return null;
    }
  },
};

interface GoogleDistanceMatrixResponse {
  status: string;
  rows?: Array<{
    elements?: Array<{
      status: string;
      distance?: { text: string; value: number };
      duration?: { text: string; value: number };
    }>;
  }>;
}
