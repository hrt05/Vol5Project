-- DropForeignKey
ALTER TABLE "public"."GroupEvent" DROP CONSTRAINT "GroupEvent_userEventId_fkey";

-- DropForeignKey
ALTER TABLE "public"."GroupEmail" DROP CONSTRAINT "GroupEmail_userEmailId_fkey";

-- DropForeignKey
ALTER TABLE "public"."EmailTask" DROP CONSTRAINT "EmailTask_userEmailId_fkey";

-- DropForeignKey
ALTER TABLE "public"."UserEmail" DROP CONSTRAINT "UserEmail_userId_fkey";

-- DropForeignKey
ALTER TABLE "public"."UserEvent" DROP CONSTRAINT "UserEvent_userId_fkey";

-- DropForeignKey
ALTER TABLE "public"."SyncMetadata" DROP CONSTRAINT "SyncMetadata_userId_fkey";

-- DropForeignKey
ALTER TABLE "public"."SyncLog" DROP CONSTRAINT "SyncLog_userId_fkey";

-- DropIndex
DROP INDEX "public"."GroupEvent_groupId_startTime_idx";

-- DropIndex
DROP INDEX "public"."GroupEvent_userId_sharedAt_idx";

-- DropIndex
DROP INDEX "public"."GroupEmail_groupId_receivedAt_idx";

-- DropIndex
DROP INDEX "public"."GroupEmail_userId_sharedAt_idx";

-- DropIndex
DROP INDEX "public"."EmailTask_userEmailId_key";

-- AlterTable
ALTER TABLE "public"."GroupEvent" DROP COLUMN "sharedAt",
DROP COLUMN "sharedBy",
DROP COLUMN "userEventId";

-- AlterTable
ALTER TABLE "public"."GroupEmail" DROP COLUMN "sharedAt",
DROP COLUMN "sharedBy",
DROP COLUMN "userEmailId";

-- AlterTable
ALTER TABLE "public"."EmailTask" DROP COLUMN "userEmailId";

-- DropTable
DROP TABLE "public"."UserEmail";

-- DropTable
DROP TABLE "public"."UserEvent";

-- DropTable
DROP TABLE "public"."SyncMetadata";

-- DropTable
DROP TABLE "public"."SyncLog";

