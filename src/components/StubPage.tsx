import { Construction } from "lucide-react";
import { PageHeader } from "@/components/ui";

/** Clearly-labeled placeholder for future-brokerage features. Nav + data model
 *  exist now; the UI is intentionally deferred until broker authority is live. */
export function StubPage({
  title,
  summary,
  willDo,
  entities,
}: {
  title: string;
  summary: string;
  willDo: string[];
  entities: string[];
}) {
  return (
    <>
      <PageHeader title={title} description="Future brokerage — not built yet" />
      <div className="card overflow-hidden">
        <div className="flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-5 py-3 text-counter-700">
          <Construction className="h-5 w-5" />
          <p className="text-sm font-semibold">
            Scaffolded stub — activates when you switch on your freight-brokerage side.
          </p>
        </div>
        <div className="p-5">
          <p className="text-slate-600">{summary}</p>

          <h3 className="mt-5 text-sm font-semibold text-slate-900">What this page will do</h3>
          <ul className="mt-2 space-y-1 text-sm text-slate-600">
            {willDo.map((w) => (
              <li key={w} className="flex gap-2">
                <span className="text-slate-300">•</span>
                {w}
              </li>
            ))}
          </ul>

          <h3 className="mt-5 text-sm font-semibold text-slate-900">Already in the data model</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {entities.map((e) => (
              <span key={e} className="badge bg-slate-100 text-slate-600">
                {e}
              </span>
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-400">
            The rate engine, mileage, and pricing modules are already isolated and reusable, so this
            will reuse the same quoting logic with no rewrite.
          </p>
        </div>
      </div>
    </>
  );
}
