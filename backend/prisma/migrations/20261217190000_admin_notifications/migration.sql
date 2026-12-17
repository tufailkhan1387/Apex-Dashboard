-- CreateTable
CREATE TABLE "admin_notifications" (
    "id" TEXT NOT NULL,
    "adminUserId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "relatedId" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "admin_notifications_adminUserId_occurredAt_idx" ON "admin_notifications"("adminUserId", "occurredAt");

-- CreateIndex
CREATE INDEX "admin_notifications_adminUserId_readAt_idx" ON "admin_notifications"("adminUserId", "readAt");

-- CreateIndex
CREATE UNIQUE INDEX "admin_notifications_adminUserId_eventType_relatedId_key" ON "admin_notifications"("adminUserId", "eventType", "relatedId");

-- AddForeignKey
ALTER TABLE "admin_notifications" ADD CONSTRAINT "admin_notifications_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
