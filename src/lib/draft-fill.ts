import type { QuoteDraft } from "@/lib/extraction/types";

// Populate an uncontrolled quote form from an extracted draft. Pure + client-safe.
// Draft keys match the input `name`s; date fields are converted to the
// datetime-local format the inputs expect.

const DATE_FIELDS = new Set(["pickupStart", "deliveryStart"]);

export function fillFormFromDraft(form: HTMLFormElement | null, draft: QuoteDraft): number {
  if (!form) return 0;
  let filled = 0;
  for (const [key, value] of Object.entries(draft)) {
    if (value === null || value === undefined || value === "") continue;
    const el = form.elements.namedItem(key) as HTMLInputElement | HTMLSelectElement | null;
    if (!el) continue;
    let v = String(value);
    if (DATE_FIELDS.has(key)) {
      const d = new Date(v);
      if (!Number.isNaN(d.getTime())) v = toLocalDatetime(d);
    }
    el.value = v;
    filled++;
  }
  return filled;
}

function toLocalDatetime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes(),
  )}`;
}
