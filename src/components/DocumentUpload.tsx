"use client";

import { useRef } from "react";
import { Upload } from "lucide-react";
import { uploadDocument } from "@/app/(ops)/documents/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { DOCUMENT_TYPES } from "@/lib/constants";

/** Reusable per-load (or general) document uploader. Works from desktop or phone. */
export function DocumentUpload({ loadId, defaultType = "OTHER" }: { loadId?: number; defaultType?: string }) {
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={formRef}
      action={async (fd) => {
        await uploadDocument(fd);
        formRef.current?.reset();
      }}
      className="flex flex-col gap-2 sm:flex-row sm:items-end"
    >
      {loadId != null && <input type="hidden" name="loadId" value={loadId} />}
      <div className="flex-1">
        <label className="text-xs font-medium text-slate-600">File</label>
        <input
          name="file"
          type="file"
          required
          accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx"
          className="mt-0.5 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand-700"
        />
      </div>
      <div>
        <label className="text-xs font-medium text-slate-600">Type</label>
        <select name="type" defaultValue={defaultType} className="input mt-0.5 py-1.5">
          {Object.entries(DOCUMENT_TYPES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <SubmitButton variant="primary" className="py-2" pendingLabel="Uploading…">
        <Upload className="h-4 w-4" /> Upload
      </SubmitButton>
    </form>
  );
}
