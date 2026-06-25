import { z } from "zod";
import { prisma } from "@/lib/db";
import { lookupLoadedMiles, roundTripMiles } from "@/lib/mileage";
import { resolveEffectivePricing, rpmMilesFor } from "@/lib/pricing";
import { evaluateRate } from "@/lib/rate-engine";

// Shared quote-evaluation pipeline, reused by the public submission action and
// the dashboard's manual-mileage flow. Wraps the mileage provider + rate engine
// so both paths produce identical, consistent results.

export interface ComputeQuoteInput {
  originCity: string;
  originState: string;
  destCity: string;
  destState: string;
  offeredRate: number;
  /** When provided, used as the loaded one-way miles (manual entry / override). */
  loadedMilesInput?: number | null;
  pickupDate?: Date | null;
}

export interface ComputedQuoteFields {
  loadedMiles: number | null;
  tripMiles: number | null;
  mileageSource: "GOOGLE" | "MANUAL" | "PCMILER" | "NONE";
  evaluation: "ACCEPT" | "COUNTER" | "DECLINE" | null;
  offeredRpm: number | null;
  recommendedCounterRate: number | null;
  evaluationReason: string | null;
}

export async function computeQuoteFields(input: ComputeQuoteInput): Promise<ComputedQuoteFields> {
  const { settings } = await resolveEffectivePricing({
    originState: input.originState,
    originCity: input.originCity,
    destState: input.destState,
    destCity: input.destCity,
    pickupDate: input.pickupDate ?? null,
  });

  // 1) Determine loaded one-way miles: explicit manual entry wins; otherwise try
  //    the configured mileage provider; otherwise leave null (UI prompts later).
  let loadedMiles: number | null = null;
  let mileageSource: ComputedQuoteFields["mileageSource"] = "NONE";

  if (input.loadedMilesInput && input.loadedMilesInput > 0) {
    loadedMiles = input.loadedMilesInput;
    mileageSource = "MANUAL";
  } else {
    const looked = await lookupLoadedMiles(
      `${input.originCity}, ${input.originState}`,
      `${input.destCity}, ${input.destState}`,
    );
    if (looked) {
      loadedMiles = Math.round(looked.loadedMiles);
      mileageSource = looked.source;
    }
  }

  const tripMiles =
    loadedMiles != null ? Math.round(roundTripMiles(loadedMiles, settings.repositionFactor)) : null;

  // 2) Evaluate the rate only if we have miles to compute RPM against.
  const rpmMiles = rpmMilesFor(settings.rpmBasis, loadedMiles, tripMiles);
  if (rpmMiles == null) {
    return {
      loadedMiles,
      tripMiles,
      mileageSource,
      evaluation: null,
      offeredRpm: null,
      recommendedCounterRate: null,
      evaluationReason: "Mileage needed to evaluate this rate.",
    };
  }

  const { pricing } = await resolveEffectivePricing({
    originState: input.originState,
    originCity: input.originCity,
    destState: input.destState,
    destCity: input.destCity,
    pickupDate: input.pickupDate ?? null,
  });

  const result = evaluateRate({
    offeredRate: input.offeredRate,
    rpmMiles,
    pricing,
    declineSendsCounter: settings.declineSendsCounter,
  });

  return {
    loadedMiles,
    tripMiles,
    mileageSource,
    evaluation: result.evaluation,
    offeredRpm: Math.round(result.offeredRpm * 100) / 100,
    recommendedCounterRate: result.recommendedCounterTotal,
    evaluationReason: result.reason,
  };
}

// ── Shared quote input schema + create helper ───────────────────────────────
// Used by both the public broker form (submitQuote) and the operator quote-entry
// page (createOperatorQuote) so the two stay in lockstep.

// Treat empty form fields as undefined so optional numbers don't coerce "" → 0.
const optionalPositiveInt = z.preprocess(
  (v) => (v === "" || v == null ? undefined : v),
  z.coerce.number().int().positive().optional(),
);

export const quoteInputSchema = z.object({
  brokerCompany: z.string().trim().min(1, "Company is required"),
  brokerContact: z.string().trim().min(1, "Contact name is required"),
  brokerEmail: z.string().trim().email("Valid email is required"),
  brokerPhone: z.string().trim().optional(),
  brokerMc: z.string().trim().optional(),
  originCity: z.string().trim().min(1, "Pickup city is required"),
  originState: z.string().trim().length(2, "Use a 2-letter state"),
  originZip: z.string().trim().optional(),
  destCity: z.string().trim().min(1, "Delivery city is required"),
  destState: z.string().trim().length(2, "Use a 2-letter state"),
  destZip: z.string().trim().optional(),
  equipmentType: z.string().trim().min(1),
  weightLbs: optionalPositiveInt,
  commodity: z.string().trim().optional(),
  pickupStart: z.string().optional(),
  deliveryStart: z.string().optional(),
  offeredRate: z.coerce.number().positive("Enter the offered rate"),
});

export type QuoteInput = z.infer<typeof quoteInputSchema>;

export function parseDateString(v?: string | null): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Evaluate + persist a quote (find-or-create its broker). Returns the new row. */
export async function createQuoteFromInput(data: QuoteInput, source: "PUBLIC_FORM" | "MANUAL") {
  const pickupDate = parseDateString(data.pickupStart);
  const computed = await computeQuoteFields({
    originCity: data.originCity,
    originState: data.originState.toUpperCase(),
    destCity: data.destCity,
    destState: data.destState.toUpperCase(),
    offeredRate: data.offeredRate,
    pickupDate,
  });

  // Find-or-create the broker (by MC number, else company + email).
  const mc = data.brokerMc?.trim() || null;
  let broker = mc
    ? await prisma.broker.findFirst({ where: { mcNumber: mc } })
    : await prisma.broker.findFirst({
        where: { companyName: data.brokerCompany, contactEmail: data.brokerEmail },
      });
  if (!broker) {
    broker = await prisma.broker.create({
      data: {
        companyName: data.brokerCompany,
        mcNumber: mc,
        contactName: data.brokerContact,
        contactEmail: data.brokerEmail,
        contactPhone: data.brokerPhone,
      },
    });
  }

  const quote = await prisma.quote.create({
    data: {
      source,
      brokerId: broker.id,
      brokerCompany: data.brokerCompany,
      brokerContact: data.brokerContact,
      brokerEmail: data.brokerEmail,
      brokerPhone: data.brokerPhone,
      brokerMc: mc,
      originCity: data.originCity,
      originState: data.originState.toUpperCase(),
      originZip: data.originZip,
      destCity: data.destCity,
      destState: data.destState.toUpperCase(),
      destZip: data.destZip,
      equipmentType: data.equipmentType,
      weightLbs: data.weightLbs,
      commodity: data.commodity,
      pickupStart: pickupDate,
      deliveryStart: parseDateString(data.deliveryStart),
      offeredRate: data.offeredRate,
      loadedMiles: computed.loadedMiles,
      tripMiles: computed.tripMiles,
      mileageSource: computed.mileageSource,
      evaluation: computed.evaluation,
      offeredRpm: computed.offeredRpm,
      recommendedCounterRate: computed.recommendedCounterRate,
      evaluationReason: computed.evaluationReason,
      status: "NEW",
    },
  });

  return { quote, broker, computed };
}
