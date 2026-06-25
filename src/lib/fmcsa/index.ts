// FMCSA broker authority check (QCMobile API).
//
// Surfaces whether a broker is active and bonded before we haul, since broker
// authority can be suspended under current bond rules. Degrades gracefully: with
// no FMCSA_WEBKEY set, returns UNKNOWN and the UI offers a SAFER lookup link.

export interface AuthorityResult {
  status: "ACTIVE" | "INACTIVE" | "UNKNOWN";
  /** FMCSA "allowed to operate" flag, when known. */
  allowedToOperate: boolean | null;
  bondOnFile: boolean;
  legalName?: string;
  dbaName?: string;
  mcNumber?: string;
  dotNumber?: string;
  checkedVia: "FMCSA_API" | "UNAVAILABLE";
  message: string;
  /** Raw carrier payload (stored for audit / future fields). */
  raw?: unknown;
}

export function isFmcsaConfigured(): boolean {
  return !!process.env.FMCSA_WEBKEY;
}

/** SAFER lookup URL for manual verification when the API isn't configured. */
export function saferUrl(params: { mc?: string | null; dot?: string | null }): string {
  if (params.dot) {
    return `https://safer.fmcsa.dot.gov/query.asp?searchtype=ANY&query_type=queryCarrierSnapshot&query_param=USDOT&query_string=${params.dot}`;
  }
  return "https://safer.fmcsa.dot.gov/CompanySnapshot.aspx";
}

export async function checkBrokerAuthority(params: {
  mc?: string | null;
  dot?: string | null;
}): Promise<AuthorityResult> {
  const webKey = process.env.FMCSA_WEBKEY;
  const mc = cleanNumber(params.mc);
  const dot = cleanNumber(params.dot);

  if (!webKey) {
    return {
      status: "UNKNOWN",
      allowedToOperate: null,
      bondOnFile: false,
      checkedVia: "UNAVAILABLE",
      mcNumber: mc ?? undefined,
      dotNumber: dot ?? undefined,
      message: "FMCSA API key not configured — verify on SAFER manually.",
    };
  }

  if (!mc && !dot) {
    return {
      status: "UNKNOWN",
      allowedToOperate: null,
      bondOnFile: false,
      checkedVia: "UNAVAILABLE",
      message: "No MC or DOT number on file to check.",
    };
  }

  try {
    const url = dot
      ? `https://mobile.fmcsa.dot.gov/qc/services/carriers/${dot}?webKey=${webKey}`
      : `https://mobile.fmcsa.dot.gov/qc/services/carriers/docket-number/${mc}?webKey=${webKey}`;

    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      return unavailable(mc, dot, `FMCSA API returned ${res.status}.`);
    }
    const data = (await res.json()) as QcMobileResponse;

    // The docket endpoint returns an array under `content`; the DOT endpoint a
    // single object. Normalize to one carrier record.
    const record = Array.isArray(data?.content) ? data.content[0]?.carrier : data?.content?.carrier;
    if (!record) {
      return unavailable(mc, dot, "No carrier record found for that number.");
    }

    const allowed = yn(record.allowedToOperate);
    // brokerAuthorityStatus "A" = active, "I" = inactive. Fall back to allowedToOperate.
    const brokerActive =
      record.brokerAuthorityStatus === "A" || (record.brokerAuthorityStatus == null && allowed === true);
    const bondOnFile = yn(record.bondInsuranceOnFile) === true;

    return {
      status: brokerActive ? "ACTIVE" : "INACTIVE",
      allowedToOperate: allowed,
      bondOnFile,
      legalName: record.legalName ?? undefined,
      dbaName: record.dbaName ?? undefined,
      mcNumber: mc ?? undefined,
      dotNumber: record.dotNumber ? String(record.dotNumber) : dot ?? undefined,
      checkedVia: "FMCSA_API",
      message: brokerActive
        ? `Authority ACTIVE${bondOnFile ? ", bond on file." : " — but no bond on file flagged."}`
        : "Authority INACTIVE or suspended — do not haul without verifying.",
      raw: record,
    };
  } catch (err) {
    return unavailable(mc, dot, `FMCSA lookup failed: ${(err as Error).message}`);
  }
}

function unavailable(mc: string | null, dot: string | null, message: string): AuthorityResult {
  return {
    status: "UNKNOWN",
    allowedToOperate: null,
    bondOnFile: false,
    checkedVia: "UNAVAILABLE",
    mcNumber: mc ?? undefined,
    dotNumber: dot ?? undefined,
    message,
  };
}

function cleanNumber(v: string | null | undefined): string | null {
  if (!v) return null;
  const digits = v.replace(/[^0-9]/g, "");
  return digits.length ? digits : null;
}

function yn(v: string | null | undefined): boolean | null {
  if (v == null) return null;
  const s = String(v).trim().toUpperCase();
  if (s === "Y" || s === "YES" || s === "A") return true;
  if (s === "N" || s === "NO" || s === "I") return false;
  return null;
}

interface QcMobileCarrier {
  legalName?: string;
  dbaName?: string;
  dotNumber?: number | string;
  allowedToOperate?: string;
  brokerAuthorityStatus?: string;
  bondInsuranceOnFile?: string;
}
interface QcMobileResponse {
  content?: { carrier?: QcMobileCarrier } | Array<{ carrier?: QcMobileCarrier }>;
}
