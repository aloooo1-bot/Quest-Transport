import Link from "next/link";
import { MapPin, CheckCircle2, XCircle, Home } from "lucide-react";
import { MIDWEST_LANES } from "@/lib/constants";

export const metadata = { title: "Lanes & Coverage" };

const DONT = [
  "Lanes outside the Midwest",
  "Loads that can't round-trip in a single legal duty day",
  "Multi-day OTR / overnights away from home base",
];

export default function LanesPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold text-slate-900">Lanes &amp; Coverage</h1>
      <p className="mt-3 max-w-2xl text-lg text-slate-600">
        We run round-trip freight out of the Chicago area <strong>across the Midwest</strong>. Every
        load is a round trip our drivers can complete inside one legal duty day and still be home
        overnight, so we prioritize lanes that fit that window.
      </p>

      <div className="mt-8 flex flex-wrap gap-3 text-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 font-medium text-brand-700">
          <Home className="h-4 w-4" /> Round trips, home nightly
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 font-medium text-brand-700">
          <MapPin className="h-4 w-4" /> {MIDWEST_LANES.length} Midwest states
        </span>
      </div>

      {/* States we serve */}
      <div className="card mt-8 p-5">
        <h2 className="flex items-center gap-2 font-semibold text-accept-700">
          <CheckCircle2 className="h-5 w-5" /> States we serve
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {MIDWEST_LANES.map((s) => (
            <div key={s.state} className="flex gap-3">
              <span className="mt-0.5 flex h-7 w-9 shrink-0 items-center justify-center rounded bg-brand-50 text-xs font-bold text-brand-700">
                {s.state}
              </span>
              <div>
                <p className="text-sm font-medium text-slate-900">{s.name}</p>
                <p className="text-xs text-slate-500">{s.metros}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-400">
          Out of our Chicago, IL base. Farther lanes are taken when they still round-trip inside a
          driver&apos;s duty day.
        </p>
      </div>

      <div className="card mt-4 p-5">
        <h2 className="flex items-center gap-2 font-semibold text-slate-600">
          <XCircle className="h-5 w-5" /> What we don&apos;t run
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-slate-600">
          {DONT.map((d) => (
            <li key={d} className="flex gap-2">
              <span className="text-slate-300">•</span>
              {d}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-400">
          Submitting one of these? It helps us both if you keep loads to our Midwest lanes.
        </p>
      </div>

      <div className="mt-8 rounded-xl bg-brand-900 p-6 text-white sm:flex sm:items-center sm:justify-between">
        <p className="text-lg font-semibold">Got a load on one of these lanes?</p>
        <Link href="/quote" className="btn mt-3 bg-white text-brand-800 hover:bg-brand-50 sm:mt-0">
          Submit it now
        </Link>
      </div>
    </div>
  );
}
