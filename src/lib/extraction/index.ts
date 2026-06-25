import type { ExtractionFile, ExtractionResult, QuoteDraft, ExtractionProvider } from "./types";
import { claudeProvider } from "./claude";

export * from "./types";

// Provider preference order (one for now; add more here).
const PROVIDERS: ExtractionProvider[] = [claudeProvider];

export function activeExtractionProvider(): ExtractionProvider | null {
  return PROVIDERS.find((p) => p.isConfigured()) ?? null;
}

export function isAutoExtractAvailable(): boolean {
  return activeExtractionProvider() !== null;
}

const EMPTY: QuoteDraft = {};

/**
 * Extract a quote draft from an uploaded rate con / screenshot. Always returns a
 * result (never throws): with no provider configured, returns an empty draft and
 * a message telling the user to fill the form manually — same graceful-fallback
 * pattern as mileage (Google → manual) and notifications (email → on-screen).
 */
export async function extractQuoteDraft(file: ExtractionFile): Promise<ExtractionResult> {
  const provider = activeExtractionProvider();
  if (!provider) {
    return {
      draft: EMPTY,
      fieldsFound: 0,
      source: "NONE",
      autoFilled: false,
      message:
        "Auto-fill isn't switched on yet — add an AI key to enable it. For now, fill the fields below (the file is optional).",
    };
  }

  try {
    const draft = await provider.extract(file);
    const fieldsFound = Object.values(draft).filter(
      (v) => v !== null && v !== undefined && v !== "",
    ).length;
    return {
      draft,
      fieldsFound,
      source: provider.name,
      autoFilled: fieldsFound > 0,
      message:
        fieldsFound > 0
          ? `Auto-filled ${fieldsFound} field${fieldsFound === 1 ? "" : "s"} — review and correct before submitting.`
          : "Couldn't read fields from that file — please fill them in manually.",
    };
  } catch (e) {
    return {
      draft: EMPTY,
      fieldsFound: 0,
      source: "NONE",
      autoFilled: false,
      message: `Auto-fill unavailable (${(e as Error).message}). Fill the fields manually.`,
    };
  }
}
