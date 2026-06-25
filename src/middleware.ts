import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

// Gate the private back office. Everything under the (ops) and (brokerage) route
// groups requires a valid session; public pages and the broker quote form do not.
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/quotes",
  "/loads",
  "/drivers",
  "/settlements",
  "/invoicing",
  "/brokers",
  "/documents",
  "/reports",
  "/compliance",
  "/settings",
  "/notifications",
  "/brokerage",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const needsAuth = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  if (!needsAuth) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (await verifySessionToken(token)) return NextResponse.next();

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    // Run on everything except static assets and the public uploads folder.
    "/((?!_next/static|_next/image|favicon.ico|uploads/|.*\\.(?:png|jpg|jpeg|svg|gif|ico|webp)).*)",
  ],
};
