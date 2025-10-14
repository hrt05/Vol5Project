-- AlterTable
ALTER TABLE "public"."GroupEmail" ADD COLUMN     "sharedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "sharedBy" TEXT;

-- AlterTable
ALTER TABLE "public"."GroupEvent" ADD COLUMN     "sharedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "sharedBy" TEXT;

-- AlterTable
ALTER TABLE "public"."User" ADD COLUMN     "appleCalDavEmail" TEXT,
ADD COLUMN     "appleCalDavPassword" TEXT;

-- CreateIndex
CREATE INDEX "GroupEmail_groupId_receivedAt_idx" ON "public"."GroupEmail"("groupId", "receivedAt");

-- CreateIndex
CREATE INDEX "GroupEmail_userId_sharedAt_idx" ON "public"."GroupEmail"("userId", "sharedAt");

-- CreateIndex
CREATE INDEX "GroupEvent_groupId_startTime_idx" ON "public"."GroupEvent"("groupId", "startTime");

-- CreateIndex
CREATE INDEX "GroupEvent_userId_sharedAt_idx" ON "public"."GroupEvent"("userId", "sharedAt");
