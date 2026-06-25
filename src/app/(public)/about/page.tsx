import { ShieldCheck, FileCheck2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { money } from "@/lib/format";

export const metadata = { title: "About & Capabilities" };
export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const company = await prisma.companyProfile.findUnique({ where: { id: 1 } });

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold text-slate-900">About {company?.dba ?? "Quest Transport"}</h1>
      <p className="mt-3 max-w-2xl text-lg text-slate-600">
        A Chicago-based regional carrier running round trips across the Midwest. Tight lanes,
        drivers home nightly, and straight answers on rates.
      </p>

      {/* Vetting card — what brokers check */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="card p-5">
          <div className="flex items-center gap-2 text-brand-700">
            <FileCheck2 className="h-5 w-5" />
            <h2 className="font-semibold">Authority</h2>
          </div>
          <dl className="mt-3 space-y-1.5 text-sm">
            <Row label="Legal name" value={company?.legalName} />
            <Row label="MC number" value={company?.mcNumber} />
            <Row label="USDOT" value={company?.dotNumber} />
            <Row label="Safety rating" value={company?.safetyRating} />
          </dl>
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2 text-brand-700">
            <ShieldCheck className="h-5 w-5" />
            <h2 className="font-semibold">Insurance</h2>
          </div>
          <dl className="mt-3 space-y-1.5 text-sm">
            <Row label="Carrier" value={company?.insuranceCarrier} />
            <Row label="Cargo coverage" value={company?.cargoCoverage ? money(company.cargoCoverage) : null} />
            <Row label="Liability coverage" value={company?.liabilityCoverage ? money(company.liabilityCoverage) : null} />
            <Row
              label="Policy"
              value={company?.insurancePolicyNo ? `On file (${company.insurancePolicyNo})` : "On file"}
            />
          </dl>
        </div>
      </div>

      <p className="mt-4 text-sm text-slate-500">
        Certificate of insurance and authority documents available on request — email{" "}
        {company?.email ?? "dispatch@questtransport.example"}.
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900">{value || "—"}</dd>
    </div>
  );
}
