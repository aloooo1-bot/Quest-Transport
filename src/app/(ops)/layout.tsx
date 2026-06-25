import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";

// Private back office. Every page in this route group is gated by requireAuth()
// (belt-and-suspenders with the middleware) and rendered inside the app shell.
export default async function OpsLayout({ children }: { children: React.ReactNode }) {
  await requireAuth();
  const unreadCount = await prisma.notification.count({
    where: { channel: "ONSCREEN", readAt: null },
  });
  return <AppShell unreadCount={unreadCount}>{children}</AppShell>;
}
