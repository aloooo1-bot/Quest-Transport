import { prisma } from "@/lib/db";
import { isEmailConfigured, sendEmail } from "./email";
import { isSmsConfigured, sendSms } from "./sms";

export { isEmailConfigured } from "./email";
export { isSmsConfigured } from "./sms";

export interface NotifyInput {
  subject: string;
  body: string;
  /** Destination email; defaults to the company's notifyEmail. */
  email?: string | null;
  /** Destination phone; defaults to the company's notifyPhone. */
  phone?: string | null;
  relatedType?: string;
  relatedId?: number;
}

/**
 * Send a notification. ALWAYS records an on-screen Notification row (so nothing
 * is ever silently lost and the MVP works with zero keys). Additionally sends
 * email/SMS when those channels are configured and enabled in company settings.
 */
export async function notify(input: NotifyInput): Promise<void> {
  const company = await prisma.companyProfile.findUnique({ where: { id: 1 } });

  // 1) Always log on-screen.
  await prisma.notification.create({
    data: {
      channel: "ONSCREEN",
      status: "LOGGED",
      subject: input.subject,
      body: input.body,
      relatedType: input.relatedType,
      relatedId: input.relatedId,
    },
  });

  // 2) Email if enabled + configured.
  const emailTo = input.email ?? company?.notifyEmail ?? null;
  if (company?.emailEnabled && emailTo && isEmailConfigured()) {
    const result = await sendEmail({ to: emailTo, subject: input.subject, body: input.body });
    await prisma.notification.create({
      data: {
        channel: "EMAIL",
        status: result.sent ? "SENT" : "FAILED",
        recipient: emailTo,
        subject: input.subject,
        body: input.body,
        relatedType: input.relatedType,
        relatedId: input.relatedId,
        error: result.error,
      },
    });
  }

  // 3) SMS if enabled + configured.
  const smsTo = input.phone ?? company?.notifyPhone ?? null;
  if (company?.smsEnabled && smsTo && isSmsConfigured()) {
    const result = await sendSms({ to: smsTo, body: `${input.subject} — ${input.body}` });
    await prisma.notification.create({
      data: {
        channel: "SMS",
        status: result.sent ? "SENT" : "FAILED",
        recipient: smsTo,
        subject: input.subject,
        body: input.body,
        relatedType: input.relatedType,
        relatedId: input.relatedId,
        error: result.error,
      },
    });
  }
}

/** Notification-channel availability, for surfacing in the UI/settings. */
export function channelStatus() {
  return {
    email: isEmailConfigured(),
    sms: isSmsConfigured(),
  };
}
