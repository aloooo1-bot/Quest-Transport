import { Phone, Mail, MapPin } from "lucide-react";
import { prisma } from "@/lib/db";
import { ContactForm } from "./ContactForm";

export const metadata = { title: "Contact" };
export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const company = await prisma.companyProfile.findUnique({ where: { id: 1 } });

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold text-slate-900">Contact</h1>
      <p className="mt-3 text-lg text-slate-600">
        Dispatch is the fastest way to reach us. For loads, use the quote form.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <ContactRow icon={Phone} label="Phone" value={company?.phone} href={company?.phone ? `tel:${company.phone}` : undefined} />
          <ContactRow icon={Mail} label="Email" value={company?.email} href={company?.email ? `mailto:${company.email}` : undefined} />
          <ContactRow
            icon={MapPin}
            label="Based in"
            value={[company?.city, company?.state].filter(Boolean).join(", ") || "Chicago, IL"}
          />
          <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
            {company?.legalName}
            {company?.mcNumber && <> · {company.mcNumber}</>}
            {company?.dotNumber && <> · DOT {company.dotNumber}</>}
          </div>
        </div>

        <ContactForm />
      </div>
    </div>
  );
}

function ContactRow({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value?: string | null;
  href?: string;
}) {
  const inner = (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
        <p className="font-medium text-slate-900">{value || "—"}</p>
      </div>
    </div>
  );
  return href ? (
    <a href={href} className="block hover:opacity-80">
      {inner}
    </a>
  ) : (
    inner
  );
}
