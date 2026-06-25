// Edge-safe session token: a signed, expiring cookie value. Used by both the
// middleware (Edge runtime) and server actions, so it relies only on Web Crypto.
//
// This is a deliberately simple single-operator login for the MVP. Swap in a
// real identity provider (e.g. Clerk / Auth.js) later without touching callers.

export const SESSION_COOKIE = "qt_session";
const THIRTY_DAYS_MS = 1000 * 60 * 60 * 24 * 30;

function getSecret(): string {
  return process.env.SESSION_SECRET || "dev-insecure-secret-change-me";
}

const encoder = new TextEncoder();

async function hmacHex(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createSessionToken(now = Date.now()): Promise<string> {
  const exp = String(now + THIRTY_DAYS_MS);
  const sig = await hmacHex(exp);
  return `${exp}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined | null,
  now = Date.now(),
): Promise<boolean> {
  if (!token) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expected = await hmacHex(payload);
  if (sig !== expected) return false;
  const exp = Number(payload);
  return Number.isFinite(exp) && exp > now;
}
