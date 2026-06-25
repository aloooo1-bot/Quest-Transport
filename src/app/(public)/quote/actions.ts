"use server";

import { quoteInputSchema, createQuoteFromInput } from "@/lib/quotes";
import { notify } from "@/lib/notifications";
import { SERVICE_DEST_STATES } from "@/lib/constants";

export interface QuoteFormState {
  ok: boolean;
  submitted?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function submitQuote(
  _prev: QuoteFormState,
  formData: FormData,
): Promise<QuoteFormState> {
  const parsed = quoteInputSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors };
  }
  const data = parsed.data;

  // Evaluated + persisted server-side. The broker never sees any of this.
  const { quote } = await createQuoteFromInput(data, "PUBLIC_FORM");

  const offLane = !SERVICE_DEST_STATES.includes(
    data.destState.toUpperCase() as (typeof SERVICE_DEST_STATES)[number],
  );

  await notify({
    subject: "New quote received",
    body: `${data.brokerCompany} — ${data.originCity}, ${data.originState} → ${data.destCity}, ${data.destState} at $${data.offeredRate.toFixed(
      0,
    )}${offLane ? " (outside core lanes)" : ""}.`,
    relatedType: "QUOTE",
    relatedId: quote.id,
  });

  return { ok: true, submitted: true };
}
