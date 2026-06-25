import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  isSameDay,
  isWithinInterval,
  addDays,
  subDays,
  addWeeks,
  subWeeks,
  addMonths,
  subMonths,
} from "date-fns";
import { LoadStatusBadge } from "@/components/badges";
import { money, lane } from "@/lib/format";

// Calendar view of loads with Day / Week / Month granularity. Each load sits on
// its pickup day. Server-rendered: the focus date + granularity live in the URL,
// and the prev/next arrows step by whatever view is active (so Day view moves one
// day at a time). Desktop shows a grid/columns; mobile shows a by-day agenda.

export type CalView = "day" | "week" | "month";

export interface CalendarLoad {
  id: number;
  loadNumber: string;
  status: string;
  originCity: string;
  originState: string;
  destCity: string;
  destState: string;
  pickupStart: Date | null;
  deliveryStart: Date | null;
  createdAt: Date;
  agreedRate: number;
  driver: { name: string } | null;
  truck: { unitNumber: string } | null;
  broker: { companyName: string } | null;
}

const STATUS_CHIP: Record<string, string> = {
  ASSIGNED: "bg-brand-100 text-brand-800",
  IN_TRANSIT: "bg-indigo-100 text-indigo-800",
  DELIVERED: "bg-counter-100 text-counter-800",
  POD_RECEIVED: "bg-counter-100 text-counter-800",
  INVOICED: "bg-purple-100 text-purple-800",
  PAID: "bg-accept-100 text-accept-800",
};
const STATUS_DOT: Record<string, string> = {
  ASSIGNED: "bg-brand-500",
  IN_TRANSIT: "bg-indigo-500",
  DELIVERED: "bg-counter-500",
  POD_RECEIVED: "bg-counter-500",
  INVOICED: "bg-purple-500",
  PAID: "bg-accept-500",
};
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const loadDay = (l: CalendarLoad): Date => l.pickupStart ?? l.deliveryStart ?? l.createdAt;
const key = (d: Date) => format(d, "yyyy-MM-dd");
const calHref = (cal: CalView, d: Date) => `/loads?view=calendar&cal=${cal}&date=${key(d)}`;

export function LoadCalendar({
  loads,
  cal,
  focusDate,
}: {
  loads: CalendarLoad[];
  cal: CalView;
  focusDate: Date;
}) {
  const today = new Date();

  // Bucket loads by day.
  const byDay = new Map<string, CalendarLoad[]>();
  for (const l of loads) {
    const k = key(loadDay(l));
    const arr = byDay.get(k);
    if (arr) arr.push(l);
    else byDay.set(k, [l]);
  }

  // Active period + nav step (arrows move by the active granularity).
  const prev =
    cal === "day" ? subDays(focusDate, 1) : cal === "week" ? subWeeks(focusDate, 1) : subMonths(focusDate, 1);
  const next =
    cal === "day" ? addDays(focusDate, 1) : cal === "week" ? addWeeks(focusDate, 1) : addMonths(focusDate, 1);

  let periodStart: Date, periodEnd: Date, label: string;
  if (cal === "day") {
    periodStart = focusDate;
    periodEnd = focusDate;
    label = format(focusDate, "EEEE, MMM d, yyyy");
  } else if (cal === "week") {
    periodStart = startOfWeek(focusDate);
    periodEnd = endOfWeek(focusDate);
    label = `${format(periodStart, "MMM d")} – ${format(periodEnd, "MMM d, yyyy")}`;
  } else {
    periodStart = startOfMonth(focusDate);
    periodEnd = endOfMonth(focusDate);
    label = format(focusDate, "MMMM yyyy");
  }

  const periodLoads = loads.filter((l) =>
    isWithinInterval(loadDay(l), { start: startOfDay(periodStart), end: endOfDay(periodEnd) }),
  );
  const periodRevenue = periodLoads.reduce((s, l) => s + l.agreedRate, 0);

  return (
    <div>
      {/* Granularity toggle */}
      <div className="mb-4 flex justify-center sm:justify-start">
        <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
          {(["day", "week", "month"] as CalView[]).map((v) => (
            <Link
              key={v}
              href={calHref(v, focusDate)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium capitalize ${
                cal === v ? "bg-brand-700 text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {v}
            </Link>
          ))}
        </div>
      </div>

      {/* Period nav + summary */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Link href={calHref(cal, prev)} className="btn-secondary px-2 py-2" aria-label={`Previous ${cal}`}>
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <h2 className="min-w-[11rem] text-center text-base font-bold text-slate-900 sm:text-lg">{label}</h2>
          <Link href={calHref(cal, next)} className="btn-secondary px-2 py-2" aria-label={`Next ${cal}`}>
            <ChevronRight className="h-4 w-4" />
          </Link>
          <Link href={calHref(cal, today)} className="btn-secondary ml-1">
            Today
          </Link>
        </div>
        <p className="text-sm text-slate-500">
          <span className="font-semibold text-slate-900">{periodLoads.length}</span> loads ·{" "}
          <span className="font-semibold text-slate-900">{money(periodRevenue)}</span> this {cal}
        </p>
      </div>

      <Legend />

      {cal === "month" && <MonthGrid byDay={byDay} focusDate={focusDate} today={today} />}
      {cal === "week" && <WeekView byDay={byDay} periodStart={periodStart} today={today} />}
      {cal === "day" && <DayView loads={byDay.get(key(focusDate)) ?? []} />}
    </div>
  );
}

// ── Month grid (desktop) + agenda (mobile) ──────────────────────────────────
function MonthGrid({
  byDay,
  focusDate,
  today,
}: {
  byDay: Map<string, CalendarLoad[]>;
  focusDate: Date;
  today: Date;
}) {
  const monthStart = startOfMonth(focusDate);
  const days = eachDayOfInterval({ start: startOfWeek(monthStart), end: endOfWeek(endOfMonth(focusDate)) });
  const weeks: Date[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const agendaDays = days.filter((d) => isSameMonth(d, monthStart) && byDay.has(key(d)));

  return (
    <>
      {/* Desktop grid */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 lg:block">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
          {WEEKDAYS.map((d) => (
            <div key={d} className="px-2 py-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
              {d}
            </div>
          ))}
        </div>
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7">
            {week.map((day) => {
              const dayLoads = byDay.get(key(day)) ?? [];
              const inMonth = isSameMonth(day, monthStart);
              const isToday = isSameDay(day, today);
              return (
                <div
                  key={key(day)}
                  className={`min-h-[112px] border-b border-r border-slate-100 p-1.5 ${inMonth ? "bg-white" : "bg-slate-50/60"}`}
                >
                  <div className="mb-1 flex justify-end">
                    <Link
                      href={calHref("day", day)}
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold hover:ring-1 hover:ring-brand-300 ${
                        isToday ? "bg-brand-700 text-white" : inMonth ? "text-slate-700" : "text-slate-300"
                      }`}
                      title={`View ${format(day, "MMM d")}`}
                    >
                      {format(day, "d")}
                    </Link>
                  </div>
                  <div className="space-y-1">
                    {dayLoads.slice(0, 3).map((l) => (
                      <Chip key={l.id} l={l} />
                    ))}
                    {dayLoads.length > 3 && (
                      <Link href={calHref("day", day)} className="block px-1 text-[11px] font-medium text-brand-600 hover:underline">
                        +{dayLoads.length - 3} more
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Mobile agenda */}
      <div className="space-y-4 lg:hidden">
        {agendaDays.length === 0 ? (
          <EmptyDay note="No loads scheduled this month." />
        ) : (
          agendaDays.map((day) => <DaySection key={key(day)} day={day} loads={byDay.get(key(day)) ?? []} />)
        )}
      </div>
    </>
  );
}

// ── Week view: each day stacked vertically as a full-width list ──────────────
// (A 7-column grid can't hold 5–6 loads per day, so the week reads top-to-bottom
// with each day's loads listed in full beneath it.)
function WeekView({
  byDay,
  periodStart,
  today,
}: {
  byDay: Map<string, CalendarLoad[]>;
  periodStart: Date;
  today: Date;
}) {
  const days = eachDayOfInterval({ start: periodStart, end: endOfWeek(periodStart) });
  return (
    <div className="space-y-5">
      {days.map((day) => {
        const dayLoads = byDay.get(key(day)) ?? [];
        const isToday = isSameDay(day, today);
        const dayTotal = dayLoads.reduce((s, l) => s + l.agreedRate, 0);
        return (
          <div key={key(day)}>
            <div className="mb-2 flex items-center gap-2 border-b border-slate-100 pb-1.5">
              <Link
                href={calHref("day", day)}
                className={`flex h-7 items-center justify-center rounded-full px-2.5 text-xs font-bold hover:opacity-90 ${
                  isToday ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {format(day, "EEE d")}
              </Link>
              <span className="text-sm font-semibold text-slate-700">{format(day, "EEEE, MMMM d")}</span>
              {dayLoads.length > 0 && (
                <span className="ml-auto text-xs text-slate-400">
                  {dayLoads.length} load{dayLoads.length === 1 ? "" : "s"} · {money(dayTotal)}
                </span>
              )}
            </div>
            {dayLoads.length === 0 ? (
              <p className="px-1 text-xs text-slate-300">No loads</p>
            ) : (
              <div className="space-y-2">
                {dayLoads.map((l) => (
                  <LoadRow key={l.id} l={l} />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Day view ─────────────────────────────────────────────────────────────────
function DayView({ loads }: { loads: CalendarLoad[] }) {
  if (loads.length === 0) return <EmptyDay note="No loads on this day." />;
  return (
    <div className="space-y-2">
      {loads.map((l) => (
        <LoadRow key={l.id} l={l} />
      ))}
    </div>
  );
}

// ── Shared pieces ────────────────────────────────────────────────────────────
function DaySection({ day, loads, showEmpty }: { day: Date; loads: CalendarLoad[]; showEmpty?: boolean }) {
  if (loads.length === 0 && !showEmpty) return null;
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-slate-700">{format(day, "EEEE, MMM d")}</p>
      {loads.length === 0 ? (
        <p className="text-xs text-slate-300">No loads</p>
      ) : (
        <div className="space-y-2">
          {loads.map((l) => (
            <LoadRow key={l.id} l={l} />
          ))}
        </div>
      )}
    </div>
  );
}

function LoadRow({ l }: { l: CalendarLoad }) {
  return (
    <Link href={`/loads/${l.id}`} className="card flex items-center justify-between gap-3 p-3 hover:border-brand-300">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_DOT[l.status] ?? "bg-slate-400"}`} />
          <span className="font-semibold text-slate-900">{l.loadNumber}</span>
        </div>
        <p className="mt-0.5 truncate text-sm text-slate-600">
          {lane(l.originCity, l.originState, l.destCity, l.destState)}
        </p>
        <p className="truncate text-xs text-slate-400">
          {l.driver?.name ?? "Unassigned"}
          {l.truck ? ` · Unit ${l.truck.unitNumber}` : ""}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-semibold text-slate-900">{money(l.agreedRate)}</p>
        <LoadStatusBadge status={l.status} />
      </div>
    </Link>
  );
}

function Chip({ l }: { l: CalendarLoad }) {
  return (
    <Link
      href={`/loads/${l.id}`}
      className={`block truncate rounded px-1.5 py-1 text-[11px] font-medium hover:opacity-80 ${
        STATUS_CHIP[l.status] ?? "bg-slate-100 text-slate-700"
      }`}
      title={`${l.loadNumber} · ${lane(l.originCity, l.originState, l.destCity, l.destState)} · ${money(l.agreedRate)}`}
    >
      {l.destCity} · {l.truck ? `#${l.truck.unitNumber}` : "—"} · {money(l.agreedRate)}
    </Link>
  );
}

function Legend() {
  return (
    <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
      {[
        ["ASSIGNED", "Assigned"],
        ["IN_TRANSIT", "In transit"],
        ["DELIVERED", "Delivered / POD"],
        ["INVOICED", "Invoiced"],
        ["PAID", "Paid"],
      ].map(([s, lbl]) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[s]}`} />
          {lbl}
        </span>
      ))}
    </div>
  );
}

function EmptyDay({ note }: { note: string }) {
  return <div className="card p-6 text-center text-sm text-slate-400">{note}</div>;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}
