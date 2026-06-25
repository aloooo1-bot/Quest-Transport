"use client";

import { Printer } from "lucide-react";

/** Triggers the browser print dialog (Save as PDF) for statements/invoices. */
export function PrintButton({ label = "Print / Save PDF" }: { label?: string }) {
  return (
    <button onClick={() => window.print()} className="btn-secondary no-print">
      <Printer className="h-4 w-4" /> {label}
    </button>
  );
}
