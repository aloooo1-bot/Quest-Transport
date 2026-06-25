"use client";

import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import { submitContact, type ContactState } from "./actions";

const initial: ContactState = { ok: false };

export function ContactForm() {
  const [state, action, pending] = useActionState(submitContact, initial);

  if (state.submitted) {
    return (
      <div className="card flex flex-col items-center gap-2 p-6 text-center">
        <CheckCircle2 className="h-10 w-10 text-accept-600" />
        <p className="font-semibold text-slate-900">Thanks — message received.</p>
        <p className="text-sm text-slate-500">We&apos;ll get back to you shortly.</p>
      </div>
    );
  }

  return (
    <form action={action} className="card space-y-4 p-5">
      {state.error && (
        <div className="rounded-lg border border-decline-500/30 bg-decline-50 px-3 py-2 text-sm text-decline-700">
          {state.error}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Name</label>
          <input name="name" required className="input" />
        </div>
        <div>
          <label className="label">Email</label>
          <input name="email" type="email" required className="input" />
        </div>
      </div>
      <div>
        <label className="label">Message</label>
        <textarea name="message" rows={4} required className="input" />
      </div>
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
