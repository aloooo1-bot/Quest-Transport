"use client";

import { useActionState, useRef } from "react";
import { Save } from "lucide-react";
import { createOperatorQuote, type OperatorQuoteState } from "../actions";
import { QuoteFields } from "@/components/QuoteFields";
import { RateConUpload } from "@/components/RateConUpload";
import { fillFormFromDraft } from "@/lib/draft-fill";

const initial: OperatorQuoteState = { ok: false };

export function OperatorQuoteForm() {
  const [state, action, pending] = useActionState(createOperatorQuote, initial);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form ref={formRef} action={action} className="space-y-6">
      {state.error && (
        <div className="rounded-lg border border-decline-500/30 bg-decline-50 px-3 py-2 text-sm text-decline-700">
          {state.error}
        </div>
      )}

      <RateConUpload onExtract={(draft) => fillFormFromDraft(formRef.current, draft)} />

      <QuoteFields errors={state.fieldErrors} />

      <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">
        <Save className="h-4 w-4" />
        {pending ? "Adding…" : "Add to triage"}
      </button>
    </form>
  );
}
