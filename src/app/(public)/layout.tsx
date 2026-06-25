import Link from "next/link";
import { prisma } from "@/lib/db";
import { PublicHeader } from "@/components/PublicHeader";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const company = await prisma.companyProfile.findUnique({ where: { id: 1 } });
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {company?.legalName ?? "Quest Transport LLC"} · Chicago, IL
          </p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            {company?.mcNumber && <span>{company.mcNumber}</span>}
            {company?.dotNumber && <span>DOT {company.dotNumber}</span>}
            <Link href="/quote" className="font-medium text-brand-700 hover:underline">
              Submit a load
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
