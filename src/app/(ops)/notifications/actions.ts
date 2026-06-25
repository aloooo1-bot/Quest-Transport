"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";

export async function markAllRead() {
  await prisma.notification.updateMany({
    where: { channel: "ONSCREEN", readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}

export async function markRead(formData: FormData) {
  const id = Number(formData.get("notificationId"));
  if (!id) return;
  await prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}
