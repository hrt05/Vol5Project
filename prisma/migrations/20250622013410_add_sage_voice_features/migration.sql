-- AlterTable
ALTER TABLE "GroupChatMessage" ADD COLUMN     "voiceContent" TEXT,
ADD COLUMN     "voiceUrl" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "sageVoiceCharacterId" TEXT,
ADD COLUMN     "sageVoiceEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sageVoiceSettings" JSONB;
