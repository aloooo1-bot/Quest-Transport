import { QuoteForm } from "./QuoteForm";
import { SERVICE_REGION_LABEL } from "@/lib/constants";

export const metadata = { title: "Submit a load" };

export default function QuotePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Submit a load</h1>
        <p className="mt-1 text-slate-600">
          Send us the lane, the details, and your rate. We run round trips out of Chicago across{" "}
          {SERVICE_REGION_LABEL} — you&apos;ll get a fast response.
        </p>
      </div>
      <QuoteForm />
    </div>
  );
}
