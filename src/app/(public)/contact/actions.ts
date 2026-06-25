"use server";

import { z } from "zod";
import { notify } from "@/lib/notifications";

const schema = z.object({
  name: z.string().trim().min(1),
  email: z.string().trim().email(),
  message: z.string().trim().min(1),
});

export interface ContactState {
  ok: boolean;
  submitted?: boolean;
  error?: string;
}

export async function submitContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const parsed = schema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, error: "Please fill in your name, a valid email, and a message." };

  const { name, email, message } = parsed.data;
  await notify({
    subject: `Contact form: ${name}`,
    body: `${message}\n\nReply to: ${email}`,
    relatedType: "CONTACT",
  });
  return { ok: true, submitted: true };
}
