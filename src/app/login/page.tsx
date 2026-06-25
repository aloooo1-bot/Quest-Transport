import { redirect } from "next/navigation";
import Link from "next/link";
import { checkPassword, startSession, isAuthenticated } from "@/lib/auth";
import { Logo } from "@/components/AppShell";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  if (await isAuthenticated()) redirect("/dashboard");
  const sp = await searchParams;
  const next = sp.next && sp.next.startsWith("/") ? sp.next : "/dashboard";
  const error = sp.error === "1";

  async function login(formData: FormData) {
    "use server";
    const password = String(formData.get("password") ?? "");
    const nextUrl = String(formData.get("next") || "/dashboard");
    const safeNext = nextUrl.startsWith("/") ? nextUrl : "/dashboard";
    if (!checkPassword(password)) {
      redirect(`/login?error=1&next=${encodeURIComponent(safeNext)}`);
    }
    await startSession();
    redirect(safeNext);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-900 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo light />
        </div>
        <div className="card p-6">
          <h1 className="text-lg font-bold text-slate-900">Operator sign in</h1>
          <p className="mt-1 text-sm text-slate-500">Back office is private. Enter your password.</p>

          {error && (
            <div className="mt-4 rounded-lg border border-decline-500/30 bg-decline-50 px-3 py-2 text-sm text-decline-700">
              Incorrect password. Try again.
            </div>
          )}

          <form action={login} className="mt-4 space-y-4">
            <input type="hidden" name="next" value={next} />
            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoFocus
                required
                className="input"
                placeholder="••••••••"
              />
            </div>
            <button type="submit" className="btn-primary w-full">
              Sign in
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-xs text-brand-300">
          Looking to submit a load?{" "}
          <Link href="/quote" className="font-semibold text-white underline">
            Broker quote form
          </Link>
        </p>
      </div>
    </main>
  );
}
