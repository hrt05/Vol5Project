/*
  Warnings:

  - You are about to drop the `Chat` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."Chat" DROP CONSTRAINT "Chat_userId_fkey";

-- AlterTable
ALTER TABLE "public"."GroupEvent" ADD COLUMN     "provider" TEXT;

-- AlterTable
ALTER TABLE "public"."GroupMember" ADD COLUMN     "provider" TEXT;

-- DropTable
DROP TABLE "public"."Chat";

-- CreateIndex
CREATE INDEX "GroupEvent_groupId_provider_idx" ON "public"."GroupEvent"("groupId", "provider");

-- CreateIndex
CREATE INDEX "GroupMember_groupId_provider_idx" ON "public"."GroupMember"("groupId", "provider");
