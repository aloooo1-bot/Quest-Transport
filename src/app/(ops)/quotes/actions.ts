"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { quoteInputSchema, createQuoteFromInput } from "@/lib/quotes";
import { notify } from "@/lib/notifications";

export interface OperatorQuoteState {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
}

/** Operator enters (or auto-fills from a rate con) a quote → lands in triage. */
export async function createOperatorQuote(
  _prev: OperatorQuoteState,
  formData: FormData,
): Promise<OperatorQuoteState> {
  const parsed = quoteInputSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors };
  }
  const data = parsed.data;

  const { quote } = await createQuoteFromInput(data, "MANUAL");

  await notify({
    subject: "Quote added to triage",
    body: `${data.brokerCompany} — ${data.originCity}, ${data.originState} → ${data.destCity}, ${data.destState} at $${data.offeredRate.toFixed(
      0,
    )}.`,
    relatedType: "QUOTE",
    relatedId: quote.id,
  });

  revalidatePath("/dashboard");
  redirect("/dashboard");
}
