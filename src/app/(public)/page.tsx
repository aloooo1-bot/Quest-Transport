import Link from "next/link";
import { ArrowRight, Clock, MapPin, ShieldCheck, Home } from "lucide-react";

export default function PublicHome() {
  return (
    <>
      {/* Hero */}
      <section className="bg-brand-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-300">
            Midwest regional carrier · Chicago
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-bold leading-tight sm:text-5xl">
            Reliable round-trip freight out of Chicago, across the Midwest.
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-brand-100">
            Quest Transport runs tight round-trip lanes throughout the Midwest with drivers home
            every night. Send us your load and rate — you&apos;ll get a fast, straight answer.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/quote" className="btn bg-white text-brand-800 hover:bg-brand-50">
              Submit a load <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/lanes" className="btn border border-brand-400 text-white hover:bg-brand-800">
              See our lanes
            </Link>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <Feature icon={MapPin} title="Midwest lanes" body="Illinois base across the Midwest — the markets we know cold." />
          <Feature icon={Clock} title="Same-day turns" body="Every load is a round trip sized to a legal duty day." />
          <Feature icon={Home} title="Drivers home nightly" body="We only take freight our drivers can run and still get home." />
          <Feature icon={ShieldCheck} title="Authority & insured" body="Active operating authority and cargo + liability coverage on file." />
        </div>
      </section>

      {/* CTA band */}
      <section className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-4 py-12 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Have a load for our lanes?</h2>
            <p className="mt-1 text-slate-600">Submit it with your rate and we&apos;ll respond shortly.</p>
          </div>
          <Link href="/quote" className="btn-primary">
            Submit a load <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </>
  );
}

function Feature({
  icon: Icon,
  title,
  body,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
}) {
  return (
    <div className="card p-5">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-500">{body}</p>
    </div>
  );
}
