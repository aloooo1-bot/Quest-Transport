"use client";

import { useRef, useState } from "react";
import { FileUp, Loader2, Sparkles } from "lucide-react";
import { extractRateCon } from "@/lib/extraction/actions";
import type { QuoteDraft } from "@/lib/extraction/types";
import { cn } from "@/lib/cn";

type Status = { busy: boolean; msg?: string; tone?: "ok" | "info" | "err" };

/**
 * Upload a rate con / load screenshot to auto-fill the quote form. Calls the
 * extraction action and hands the parent a draft to populate fields with. Works
 * today in manual-fallback mode (shows guidance); auto-fills once AI is wired.
 */
export function RateConUpload({ onExtract }: { onExtract: (draft: QuoteDraft) => void }) {
  const [status, setStatus] = useState<Status>({ busy: false });
  const [fileName, setFileName] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setFileName(file.name);
    setStatus({ busy: true, msg: "Reading your file…" });
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await extractRateCon(fd);
      if (res.autoFilled) onExtract(res.draft);
      setStatus({ busy: false, msg: res.message, tone: res.autoFilled ? "ok" : "info" });
    } catch {
      setStatus({ busy: false, msg: "Couldn't process that file. Fill the fields manually.", tone: "err" });
    }
  }

  return (
    <div
      className="rounded-xl border border-dashed border-brand-300 bg-brand-50/40 p-4"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const f = e.dataTransfer.files?.[0];
        if (f) handleFile(f);
      }}
    >
      <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:items-center sm:gap-3 sm:text-left">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
          <Sparkles className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">Have a rate con or screenshot? Auto-fill it.</p>
          <p className="text-xs text-slate-500">
            Drop a PDF or photo of the load here and we&apos;ll fill in what we can.
          </p>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={status.busy}
          className="btn-secondary shrink-0"
        >
          {status.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
          {status.busy ? "Reading…" : "Upload file"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.webp,.heic"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
      </div>

      {status.msg && (
        <p
          className={cn(
            "mt-3 rounded-lg px-3 py-2 text-xs",
            status.tone === "ok" && "bg-accept-50 text-accept-700",
            status.tone === "err" && "bg-decline-50 text-decline-700",
            (status.tone === "info" || !status.tone) && "bg-white text-slate-600",
          )}
        >
          {fileName && <span className="font-medium">{fileName}: </span>}
          {status.msg}
        </p>
      )}
    </div>
  );
}
