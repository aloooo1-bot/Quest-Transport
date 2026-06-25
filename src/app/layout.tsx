import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Quest Transport",
    template: "%s · Quest Transport",
  },
  description:
    "Regional round-trip trucking out of Chicago, serving the Midwest. Carrier operations platform.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
