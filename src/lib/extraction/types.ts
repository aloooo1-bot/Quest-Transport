import { z } from "zod";

// Rate-con / load-offer extraction — types + the schema the AI will fill.
// Keys deliberately match the quote form's input `name`s so a draft can fill the
// form directly. All fields optional: extraction returns only what it finds.

export const quoteDraftSchema = z.object({
  brokerCompany: z.string().nullish(),
  brokerContact: z.string().nullish(),
  brokerEmail: z.string().nullish(),
  brokerPhone: z.string().nullish(),
  brokerMc: z.string().nullish(),
  originCity: z.string().nullish(),
  originState: z.string().nullish(),
  originZip: z.string().nullish(),
  destCity: z.string().nullish(),
  destState: z.string().nullish(),
  destZip: z.string().nullish(),
  equipmentType: z.string().nullish(), // DRY_VAN | REEFER | FLATBED | STEP_DECK | OTHER
  weightLbs: z.number().nullish(),
  commodity: z.string().nullish(),
  pickupStart: z.string().nullish(), // ISO 8601
  deliveryStart: z.string().nullish(), // ISO 8601
  offeredRate: z.number().nullish(),
});

export type QuoteDraft = z.infer<typeof quoteDraftSchema>;

export interface ExtractionFile {
  base64: string;
  mimeType: string;
  fileName: string;
}

export interface ExtractionResult {
  draft: QuoteDraft;
  fieldsFound: number;
  source: "CLAUDE" | "NONE";
  /** True when at least one field was extracted (UI should pre-fill). */
  autoFilled: boolean;
  message: string;
}

/**
 * The seam for swapping extraction engines (mirrors the mileage provider seam).
 * Today: a Claude provider (stubbed — see claude.ts). Tomorrow: a local-OCR
 * provider, a different model, etc. Implement and register in extraction/index.ts.
 */
export interface ExtractionProvider {
  name: "CLAUDE";
  /** True when the provider has the key/config it needs to run. */
  isConfigured(): boolean;
  extract(file: ExtractionFile): Promise<QuoteDraft>;
}
