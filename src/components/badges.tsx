import { cn } from "@/lib/cn";
import {
  LOAD_STATUS,
  QUOTE_STATUS,
  INVOICE_STATUS,
  EVALUATION,
  AUTHORITY_STATUS,
  BROKER_RATING,
  type LoadStatus,
  type QuoteStatus,
  type InvoiceStatus,
  type Evaluation,
  type AuthorityStatus,
  type BrokerRating,
} from "@/lib/constants";
import type { TriageState } from "@/lib/rate-engine";

type Tone = "green" | "amber" | "red" | "blue" | "slate" | "purple" | "indigo";

const TONE: Record<Tone, string> = {
  green: "bg-accept-50 text-accept-700 ring-1 ring-inset ring-accept-500/20",
  amber: "bg-counter-50 text-counter-700 ring-1 ring-inset ring-counter-500/20",
  red: "bg-decline-50 text-decline-700 ring-1 ring-inset ring-decline-500/20",
  blue: "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-500/20",
  indigo: "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-500/20",
  purple: "bg-purple-50 text-purple-700 ring-1 ring-inset ring-purple-500/20",
  slate: "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-500/20",
};

export function Badge({
  tone = "slate",
  children,
  className,
}: {
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return <span className={cn("badge", TONE[tone], className)}>{children}</span>;
}

// ── Triage (dashboard) ────────────────────────────────────────────────────────
const TRIAGE_TONE: Record<TriageState, Tone> = {
  ACCEPT_ELIGIBLE: "green",
  COUNTER: "amber",
  DECLINE: "red",
  NO_CAPACITY: "purple",
  NOT_FEASIBLE: "purple",
  NEEDS_MILEAGE: "slate",
};
const TRIAGE_LABEL: Record<TriageState, string> = {
  ACCEPT_ELIGIBLE: "Accept-eligible",
  COUNTER: "Counter",
  DECLINE: "Decline",
  NO_CAPACITY: "No capacity",
  NOT_FEASIBLE: "Not home-feasible",
  NEEDS_MILEAGE: "Needs mileage",
};
export function TriageBadge({ state }: { state: TriageState }) {
  return <Badge tone={TRIAGE_TONE[state]}>{TRIAGE_LABEL[state]}</Badge>;
}

// ── Rate evaluation ───────────────────────────────────────────────────────────
const EVAL_TONE: Record<Evaluation, Tone> = { ACCEPT: "green", COUNTER: "amber", DECLINE: "red" };
export function EvaluationBadge({ evaluation }: { evaluation: Evaluation | string | null }) {
  if (!evaluation) return <Badge tone="slate">—</Badge>;
  const e = evaluation as Evaluation;
  return <Badge tone={EVAL_TONE[e] ?? "slate"}>{EVALUATION[e] ?? evaluation}</Badge>;
}

// ── Load status ───────────────────────────────────────────────────────────────
const LOAD_TONE: Record<LoadStatus, Tone> = {
  ASSIGNED: "blue",
  IN_TRANSIT: "indigo",
  DELIVERED: "amber",
  POD_RECEIVED: "amber",
  INVOICED: "purple",
  PAID: "green",
  CANCELLED: "slate",
};
export function LoadStatusBadge({ status }: { status: LoadStatus | string }) {
  const s = status as LoadStatus;
  return <Badge tone={LOAD_TONE[s] ?? "slate"}>{LOAD_STATUS[s] ?? status}</Badge>;
}

// ── Quote status ──────────────────────────────────────────────────────────────
const QUOTE_TONE: Record<QuoteStatus, Tone> = {
  NEW: "blue",
  COUNTERED: "amber",
  ACCEPTED: "green",
  DECLINED: "red",
  EXPIRED: "slate",
};
export function QuoteStatusBadge({ status }: { status: QuoteStatus | string }) {
  const s = status as QuoteStatus;
  return <Badge tone={QUOTE_TONE[s] ?? "slate"}>{QUOTE_STATUS[s] ?? status}</Badge>;
}

// ── Invoice status ────────────────────────────────────────────────────────────
const INVOICE_TONE: Record<InvoiceStatus, Tone> = {
  DRAFT: "slate",
  SENT: "blue",
  PAID: "green",
  OVERDUE: "red",
  WRITTEN_OFF: "slate",
};
export function InvoiceStatusBadge({ status }: { status: InvoiceStatus | string }) {
  const s = status as InvoiceStatus;
  return <Badge tone={INVOICE_TONE[s] ?? "slate"}>{INVOICE_STATUS[s] ?? status}</Badge>;
}

// ── FMCSA authority ───────────────────────────────────────────────────────────
const AUTH_TONE: Record<AuthorityStatus, Tone> = { ACTIVE: "green", INACTIVE: "red", UNKNOWN: "slate" };
export function AuthorityBadge({ status }: { status: AuthorityStatus | string }) {
  const s = status as AuthorityStatus;
  return <Badge tone={AUTH_TONE[s] ?? "slate"}>{AUTHORITY_STATUS[s] ?? status}</Badge>;
}

// ── Broker rating ─────────────────────────────────────────────────────────────
const RATING_TONE: Record<BrokerRating, Tone> = { PREFERRED: "green", NEUTRAL: "slate", CAUTION: "amber" };
export function BrokerRatingBadge({ rating }: { rating: BrokerRating | string }) {
  const s = rating as BrokerRating;
  return <Badge tone={RATING_TONE[s] ?? "slate"}>{BROKER_RATING[s] ?? rating}</Badge>;
}
