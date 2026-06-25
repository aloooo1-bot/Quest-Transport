import Link from "next/link";
import { FileText, ExternalLink, Trash2, Upload } from "lucide-react";
import { prisma } from "@/lib/db";
import { PageHeader, Section, EmptyState } from "@/components/ui";
import { Badge } from "@/components/badges";
import { SubmitButton } from "@/components/SubmitButton";
import { DOCUMENT_TYPES } from "@/lib/constants";
import { shortDate, lane } from "@/lib/format";
import { uploadDocument, deleteDocument } from "./actions";

export const metadata = { title: "Documents" };
export const dynamic = "force-dynamic";

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; load?: string }>;
}) {
  const sp = await searchParams;

  const where: { type?: string; loadId?: number } = {};
  if (sp.type && sp.type in DOCUMENT_TYPES) where.type = sp.type;
  if (sp.load) where.loadId = Number(sp.load);

  const [documents, loads] = await Promise.all([
    prisma.document.findMany({ where, include: { load: true }, orderBy: { uploadedAt: "desc" } }),
    prisma.load.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
  ]);

  return (
    <>
      <PageHeader title="Documents" description="Rate confirmations, BOLs, and PODs — filed by load." />

      <Section title="Upload a document">
        <form action={uploadDocument} className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <div className="sm:col-span-2">
            <label className="label">File</label>
            <input
              name="file"
              type="file"
              required
              accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx"
              className="mt-1 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand-700"
            />
          </div>
          <div>
            <label className="label">Type</label>
            <select name="type" defaultValue="RATE_CON" className="input">
              {Object.entries(DOCUMENT_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Load</label>
            <select name="loadId" defaultValue="" className="input">
              <option value="">General (no load)</option>
              {loads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.loadNumber}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <SubmitButton variant="primary" pendingLabel="Uploading…">
              <Upload className="h-4 w-4" /> Upload
            </SubmitButton>
          </div>
        </form>
      </Section>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500">Filter:</span>
        <Link
          href="/documents"
          className={`rounded-full px-3 py-1 text-xs font-medium ${!sp.type ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-600"}`}
        >
          All
        </Link>
        {Object.entries(DOCUMENT_TYPES).map(([k, v]) => (
          <Link
            key={k}
            href={`/documents?type=${k}`}
            className={`rounded-full px-3 py-1 text-xs font-medium ${sp.type === k ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-600"}`}
          >
            {v}
          </Link>
        ))}
      </div>

      <div className="mt-4">
        <Section title={`${documents.length} document${documents.length === 1 ? "" : "s"}`}>
          {documents.length === 0 ? (
            <EmptyState title="No documents" description="Upload a rate con, BOL, or POD above, or from any load page." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {documents.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">{d.fileName}</p>
                      <p className="text-xs text-slate-400">
                        {shortDate(d.uploadedAt)}
                        {d.load && (
                          <>
                            {" · "}
                            <Link href={`/loads/${d.loadId}`} className="text-brand-700 hover:underline">
                              {d.load.loadNumber}
                            </Link>{" "}
                            ({lane(d.load.originCity, d.load.originState, d.load.destCity, d.load.destState)})
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <Badge tone="slate">{DOCUMENT_TYPES[d.type as keyof typeof DOCUMENT_TYPES] ?? d.type}</Badge>
                    <a href={d.url} target="_blank" rel="noreferrer" className="text-brand-700 hover:text-brand-800">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                    <form action={deleteDocument}>
                      <input type="hidden" name="documentId" value={d.id} />
                      <button type="submit" className="text-slate-400 hover:text-decline-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
