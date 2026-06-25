import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OperatorQuoteForm } from "./OperatorQuoteForm";
import { isAutoExtractAvailable } from "@/lib/extraction";
import { InfoBanner } from "@/components/ui";

export const metadata = { title: "New quote" };
export const dynamic = "force-dynamic";

export default function NewQuotePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/dashboard" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>

      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">New quote</h1>
        <p className="mt-1 text-sm text-slate-500">
          Drop in a rate con or screenshot to auto-fill, or enter a load you got by phone/email. It
          lands in triage with your floor evaluation.
        </p>
      </div>

      {!isAutoExtractAvailable() && (
        <div className="mb-4">
          <InfoBanner tone="amber">
            Rate-con auto-fill isn&apos;t switched on yet — uploads currently just guide you to fill the
            form. Add an AI key to turn on automatic extraction (see README).
          </InfoBanner>
        </div>
      )}

      <OperatorQuoteForm />
    </div>
  );
}
