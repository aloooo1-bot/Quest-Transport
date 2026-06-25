import type { ExtractionProvider, ExtractionFile, QuoteDraft } from "./types";

// Claude rate-con extraction — provider STUB. The plumbing (upload, editable
// draft, document filing, provider seam) is fully built; the AI call is the
// single remaining wire-up. Claude reads PDFs and images natively, which is why
// it handles the wildly varying formats of real rate confirmations.
//
// ── To switch this on (≈15 minutes): ─────────────────────────────────────────
//  1. npm i ai @ai-sdk/anthropic
//       (or use the Vercel AI Gateway with model string "anthropic/claude-haiku-4-5")
//  2. Set ANTHROPIC_API_KEY in .env  (or AI_GATEWAY_API_KEY for the gateway).
//  3. Replace the body of extract() with the sketch below and change
//     isConfigured() to: return !!process.env.ANTHROPIC_API_KEY;
//
// ── Implementation sketch (AI SDK v6, generateObject): ───────────────────────
//
//   import { generateObject } from "ai";
//   import { anthropic } from "@ai-sdk/anthropic";
//   import { quoteDraftSchema } from "./types";
//
//   async extract(file: ExtractionFile): Promise<QuoteDraft> {
//     const isPdf = file.mimeType === "application/pdf";
//     const { object } = await generateObject({
//       model: anthropic("claude-haiku-4-5"), // cheap + fast; use sonnet-4-6 for poor scans
//       schema: quoteDraftSchema,
//       messages: [{
//         role: "user",
//         content: [
//           { type: "text", text: EXTRACTION_PROMPT },
//           isPdf
//             ? { type: "file", data: file.base64, mediaType: "application/pdf" }
//             : { type: "image", image: `data:${file.mimeType};base64,${file.base64}` },
//         ],
//       }],
//     });
//     return object;
//   }
//
// Cost is well under a cent per document with Haiku.

export const EXTRACTION_PROMPT = `You are extracting a truckload freight offer / rate confirmation
into structured fields. Return ONLY fields you can find; leave anything missing null.
Rules:
- US states as 2-letter codes (e.g. IL, IN, MI).
- equipmentType must be one of: DRY_VAN, REEFER, FLATBED, STEP_DECK, OTHER.
- offeredRate and weightLbs are plain numbers (no "$", no commas).
- Dates/times as ISO 8601.
- brokerCompany/brokerContact/brokerMc identify the broker offering the load.
- offeredRate is the total linehaul rate the broker is paying for this load.`;

export const claudeProvider: ExtractionProvider = {
  name: "CLAUDE",
  // Returns false until extract() is implemented, so the UI consistently shows
  // the manual fallback. Flip to `!!process.env.ANTHROPIC_API_KEY` when wired.
  isConfigured() {
    return false;
  },
  async extract(_file: ExtractionFile): Promise<QuoteDraft> {
    throw new Error(
      "Claude extraction is not wired up yet — see src/lib/extraction/claude.ts for the 3-step enable.",
    );
  },
};
