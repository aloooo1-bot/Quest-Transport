"use server";

import { revalidatePath } from "next/cache";
import { writeFile, mkdir, unlink } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";

// Document storage. MVP writes to /public/uploads on local disk; the contract
// (Document row + public URL) is identical to what Vercel Blob / S3 would return,
// so swapping the storage backend later doesn't touch callers.

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

function sanitize(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
}

export async function uploadDocument(formData: FormData) {
  const file = formData.get("file") as File | null;
  const type = String(formData.get("type") || "OTHER");
  const loadIdRaw = formData.get("loadId");
  const loadId = loadIdRaw ? Number(loadIdRaw) : null;
  const notes = (formData.get("notes") as string) || null;

  if (!file || file.size === 0) return;

  await mkdir(UPLOAD_DIR, { recursive: true });
  const safe = sanitize(file.name || "upload");
  const storedName = `${Date.now()}-${safe}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(UPLOAD_DIR, storedName), bytes);

  await prisma.document.create({
    data: {
      loadId,
      type,
      fileName: file.name || safe,
      storedName,
      url: `/uploads/${storedName}`,
      mimeType: file.type || null,
      sizeBytes: file.size,
      notes,
    },
  });

  if (loadId) revalidatePath(`/loads/${loadId}`);
  revalidatePath("/documents");
}

export async function deleteDocument(formData: FormData) {
  const id = Number(formData.get("documentId"));
  if (!id) return;
  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc) return;
  try {
    await unlink(path.join(UPLOAD_DIR, doc.storedName));
  } catch {
    // File may already be gone; deleting the record is what matters.
  }
  await prisma.document.delete({ where: { id } });
  if (doc.loadId) revalidatePath(`/loads/${doc.loadId}`);
  revalidatePath("/documents");
}
