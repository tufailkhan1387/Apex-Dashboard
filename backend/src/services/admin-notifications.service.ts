import type { AdminNotification, Inquiry } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";

export type PublicAdminNotification = {
  id: string;
  title: string;
  detail: string;
  time: string;
  kind: "inquiry";
  eventType: string;
  unread: boolean;
  relatedId: string | null;
  href: string | null;
};

function formatRelativeTime(date: Date, now = new Date()) {
  const diffMs = now.getTime() - date.getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function toPublic(row: AdminNotification): PublicAdminNotification {
  const relatedId = row.relatedId?.trim() || null;
  return {
    id: row.id,
    title: row.title,
    detail: row.detail,
    time: formatRelativeTime(row.occurredAt),
    kind: "inquiry",
    eventType: row.eventType,
    unread: row.readAt == null,
    relatedId,
    href: relatedId ? `/admin/inquiries/${relatedId}` : null,
  };
}

async function assertActiveAdmin(adminUserId: string) {
  const admin = await prisma.user.findUnique({ where: { id: adminUserId } });
  if (!admin || admin.role !== "SUPER_ADMIN" || !admin.isActive) {
    throw new AppError(403, "Only active super admins can view notifications");
  }
  return admin;
}

/** Create an unread "new inquiry" alert for every active Super Admin. */
export async function notifyAdminsOfNewInquiry(inquiry: Inquiry) {
  const admins = await prisma.user.findMany({
    where: { role: "SUPER_ADMIN", isActive: true },
    select: { id: true },
  });
  if (admins.length === 0) return { created: 0 };

  const title = `New inquiry — ${inquiry.fullName}`;
  const detail = `${inquiry.clinicName} · ${inquiry.inquiryType} · ${inquiry.source}`;
  const occurredAt = inquiry.receivedAt;

  await prisma.$transaction(
    admins.map((admin) =>
      prisma.adminNotification.upsert({
        where: {
          adminUserId_eventType_relatedId: {
            adminUserId: admin.id,
            eventType: "inquiry_created",
            relatedId: inquiry.id,
          },
        },
        create: {
          adminUserId: admin.id,
          kind: "inquiry",
          eventType: "inquiry_created",
          title,
          detail,
          relatedId: inquiry.id,
          occurredAt,
        },
        update: {
          title,
          detail,
          occurredAt,
          readAt: null,
        },
      }),
    ),
  );

  return { created: admins.length };
}

export async function listNotificationsForAdmin(adminUserId: string) {
  await assertActiveAdmin(adminUserId);
  const rows = await prisma.adminNotification.findMany({
    where: { adminUserId },
    orderBy: { occurredAt: "desc" },
    take: 50,
  });
  return rows.map(toPublic);
}

export async function markAllNotificationsReadForAdmin(adminUserId: string) {
  await assertActiveAdmin(adminUserId);
  const result = await prisma.adminNotification.updateMany({
    where: { adminUserId, readAt: null },
    data: { readAt: new Date() },
  });
  return { marked: result.count };
}

export async function markNotificationReadForAdmin(adminUserId: string, notificationId: string) {
  await assertActiveAdmin(adminUserId);
  const row = await prisma.adminNotification.findFirst({
    where: { id: notificationId, adminUserId },
  });
  if (!row) throw new AppError(404, "Notification not found");
  if (row.readAt) return { marked: 0, id: row.id, relatedId: row.relatedId };

  await prisma.adminNotification.update({
    where: { id: row.id },
    data: { readAt: new Date() },
  });
  return { marked: 1, id: row.id, relatedId: row.relatedId };
}
