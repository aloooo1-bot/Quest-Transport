"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/AppShell";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/lanes", label: "Lanes & Coverage" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" aria-label="Quest Transport home">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="text-sm font-medium text-slate-600 hover:text-brand-700">
              {l.label}
            </Link>
          ))}
          <Link href="/quote" className="btn-primary">
            Submit a load
          </Link>
          <Link href="/login" className="text-sm font-medium text-slate-400 hover:text-slate-700">
            Operator login
          </Link>
        </nav>

        <button
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle menu"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <nav className="space-y-1 border-t border-slate-200 px-4 py-3 md:hidden">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-2 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {l.label}
            </Link>
          ))}
          <Link href="/quote" onClick={() => setOpen(false)} className="btn-primary mt-2 w-full">
            Submit a load
          </Link>
          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-2 py-2 text-sm font-medium text-slate-400"
          >
            Operator login
          </Link>
        </nav>
      )}
    </header>
  );
}
