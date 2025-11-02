/*
  Warnings:

  - A unique constraint covering the columns `[userId,icloudMessageId]` on the table `UserEmail` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[userId,caldavEventId]` on the table `UserEvent` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "public"."UserEmail" ADD COLUMN     "icloudMessageId" TEXT,
ADD COLUMN     "provider" TEXT NOT NULL DEFAULT 'google',
ALTER COLUMN "gmailMessageId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "public"."UserEvent" ADD COLUMN     "caldavEventId" TEXT,
ADD COLUMN     "caldavUrl" TEXT,
ADD COLUMN     "provider" TEXT NOT NULL DEFAULT 'google',
ALTER COLUMN "googleEventId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "UserEmail_userId_provider_idx" ON "public"."UserEmail"("userId", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "UserEmail_userId_icloudMessageId_key" ON "public"."UserEmail"("userId", "icloudMessageId");

-- CreateIndex
CREATE INDEX "UserEvent_userId_provider_idx" ON "public"."UserEvent"("userId", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "UserEvent_userId_caldavEventId_key" ON "public"."UserEvent"("userId", "caldavEventId");
