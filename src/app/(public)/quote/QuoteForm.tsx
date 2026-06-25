"use client";

import { useActionState, useRef } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { submitQuote, type QuoteFormState } from "./actions";
import { QuoteFields } from "@/components/QuoteFields";
import { RateConUpload } from "@/components/RateConUpload";
import { fillFormFromDraft } from "@/lib/draft-fill";

const initial: QuoteFormState = { ok: false };

export function QuoteForm() {
  const [state, formAction, pending] = useActionState(submitQuote, initial);
  const formRef = useRef<HTMLFormElement>(null);

  if (state.submitted) {
    return (
      <div className="card flex flex-col items-center gap-3 p-8 text-center">
        <CheckCircle2 className="h-12 w-12 text-accept-600" />
        <h2 className="text-xl font-bold text-slate-900">Quote received</h2>
        <p className="max-w-md text-slate-600">
          Thanks — we&apos;ve got your load and you&apos;ll get a response shortly. We&apos;ll reach
          out at the email you provided.
        </p>
        <a href="/quote" className="btn-secondary mt-2">
          Submit another load
        </a>
      </div>
    );
  }

  return (
    <form ref={formRef} action={formAction} className="space-y-6">
      {state.error && (
        <div className="rounded-lg border border-decline-500/30 bg-decline-50 px-3 py-2 text-sm text-decline-700">
          {state.error}
        </div>
      )}

      <RateConUpload onExtract={(draft) => fillFormFromDraft(formRef.current, draft)} />

      <QuoteFields errors={state.fieldErrors} />

      <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">
        <Send className="h-4 w-4" />
        {pending ? "Submitting…" : "Submit load"}
      </button>
    </form>
  );
}
