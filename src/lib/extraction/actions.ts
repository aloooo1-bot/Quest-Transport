"use server";

import { extractQuoteDraft, type ExtractionResult } from "./index";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Server action called from the upload widget on both the broker quote form and
 * the operator quote-entry page. Reads the uploaded PDF/image and returns a draft
 * for the client to pre-fill the form with. Does not persist the file — the
 * official rate con is filed separately on the load's Documents.
 */
export async function extractRateCon(formData: FormData): Promise<ExtractionResult> {
  const file = formData.get("file") as File | null;
  const none = (message: string): ExtractionResult => ({
    draft: {},
    fieldsFound: 0,
    source: "NONE",
    autoFilled: false,
    message,
  });

  if (!file || file.size === 0) return none("No file provided.");
  if (file.size > MAX_BYTES) return none("That file is over 10 MB — try a smaller PDF or screenshot.");

  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  return extractQuoteDraft({
    base64,
    mimeType: file.type || "application/octet-stream",
    fileName: file.name || "upload",
  });
}
