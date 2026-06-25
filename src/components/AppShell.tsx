"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Bell, LogOut, ExternalLink } from "lucide-react";
import { NAV_GROUPS } from "./nav-items";
import { cn } from "@/lib/cn";

// Responsive app shell: fixed sidebar on desktop, slide-over drawer on mobile.
// Designed phone-first — the owner triages between calls on a small screen.

export function AppShell({
  children,
  unreadCount,
}: {
  children: React.ReactNode;
  unreadCount: number;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="min-h-screen lg:flex">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
          aria-label="Open menu"
        >
          <Menu className="h-6 w-6" />
        </button>
        <Link href="/dashboard" className="flex items-center gap-2 font-bold text-brand-800">
          <Logo />
        </Link>
        <Link href="/notifications" className="relative rounded-lg p-1.5 text-slate-600 hover:bg-slate-100">
          <Bell className="h-6 w-6" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-decline-600 px-1 text-[10px] font-bold text-white">
              {unreadCount}
            </span>
          )}
        </Link>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] bg-brand-900 p-4 text-white shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <Logo light />
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="p-1">
                <X className="h-6 w-6" />
              </button>
            </div>
            <NavList pathname={pathname} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-brand-900 p-4 text-white lg:flex lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        <Link href="/dashboard" className="mb-6 flex items-center gap-2">
          <Logo light />
        </Link>
        <NavList pathname={pathname} />
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

function NavList({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-1 flex-col gap-6">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-brand-300">
            {group.title}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-brand-700 text-white"
                        : "text-brand-100 hover:bg-brand-800 hover:text-white",
                    )}
                  >
                    <Icon className="h-4.5 w-4.5 shrink-0" style={{ width: 18, height: 18 }} />
                    <span className="truncate">{item.label}</span>
                    {item.stub && (
                      <span className="ml-auto rounded bg-brand-800 px-1.5 py-0.5 text-[10px] font-semibold text-brand-200">
                        Soon
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <div className="mt-auto space-y-0.5 border-t border-brand-800 pt-4">
        <Link
          href="/notifications"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium text-brand-100 hover:bg-brand-800 hover:text-white"
        >
          <Bell style={{ width: 18, height: 18 }} />
          Notifications
        </Link>
        <Link
          href="/"
          target="_blank"
          className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium text-brand-100 hover:bg-brand-800 hover:text-white"
        >
          <ExternalLink style={{ width: 18, height: 18 }} />
          View public site
        </Link>
        <form action="/api/auth/logout" method="post">
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium text-brand-100 hover:bg-brand-800 hover:text-white"
          >
            <LogOut style={{ width: 18, height: 18 }} />
            Sign out
          </button>
        </form>
      </div>
    </nav>
  );
}

export function Logo({ light }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-lg font-black",
          light ? "bg-white text-brand-800" : "bg-brand-700 text-white",
        )}
      >
        Q
      </span>
      <span className={cn("text-base font-bold tracking-tight", light ? "text-white" : "text-brand-900")}>
        Quest Transport
      </span>
    </span>
  );
}
