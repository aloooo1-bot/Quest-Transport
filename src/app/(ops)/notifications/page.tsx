import { Bell, Mail, MessageSquare, Monitor } from "lucide-react";
import { prisma } from "@/lib/db";
import { PageHeader, Section, EmptyState, InfoBanner } from "@/components/ui";
import { Badge } from "@/components/badges";
import { SubmitButton } from "@/components/SubmitButton";
import { channelStatus } from "@/lib/notifications";
import { dateTime } from "@/lib/format";
import { markAllRead, markRead } from "./actions";

export const metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

const CHANNEL_ICON = { ONSCREEN: Monitor, EMAIL: Mail, SMS: MessageSquare } as const;

export default async function NotificationsPage() {
  const notifications = await prisma.notification.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const channels = channelStatus();
  const unread = notifications.filter((n) => n.channel === "ONSCREEN" && !n.readAt).length;

  return (
    <>
      <PageHeader
        title="Notifications"
        description="On-screen always works with zero keys. Email/SMS send when configured."
        actions={
          unread > 0 ? (
            <form action={markAllRead}>
              <SubmitButton variant="secondary" pendingLabel="…">
                Mark all read
              </SubmitButton>
            </form>
          ) : undefined
        }
      />

      {(!channels.email || !channels.sms) && (
        <div className="mb-4">
          <InfoBanner tone="amber">
            {!channels.email && "Email (Resend) is not configured. "}
            {!channels.sms && "SMS (Twilio) is not configured. "}
            Notifications are logged on-screen here regardless. Add keys in Settings to switch on
            outbound delivery.
          </InfoBanner>
        </div>
      )}

      <Section title={`${notifications.length} recent · ${unread} unread`}>
        {notifications.length === 0 ? (
          <EmptyState title="No notifications" description="Quote and load activity shows up here." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {notifications.map((n) => {
              const Icon = CHANNEL_ICON[n.channel as keyof typeof CHANNEL_ICON] ?? Bell;
              const isUnread = n.channel === "ONSCREEN" && !n.readAt;
              return (
                <li key={n.id} className={`flex items-start gap-3 py-3 ${isUnread ? "" : "opacity-70"}`}>
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">{n.subject}</p>
                      {isUnread && <span className="h-2 w-2 rounded-full bg-brand-600" />}
                      {n.status === "FAILED" && <Badge tone="red">Send failed</Badge>}
                      {n.channel !== "ONSCREEN" && n.status === "SENT" && <Badge tone="green">Sent</Badge>}
                    </div>
                    <p className="mt-0.5 whitespace-pre-line text-sm text-slate-600">{n.body}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {dateTime(n.createdAt)}
                      {n.recipient && ` · ${n.recipient}`}
                      {n.error && ` · ${n.error}`}
                    </p>
                  </div>
                  {isUnread && (
                    <form action={markRead}>
                      <input type="hidden" name="notificationId" value={n.id} />
                      <button type="submit" className="text-xs font-medium text-brand-700 hover:underline">
                        Mark read
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </>
  );
}
