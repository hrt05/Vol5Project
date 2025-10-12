-- CreateTable
CREATE TABLE "UserEmail" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gmailMessageId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "fromEmail" TEXT NOT NULL,
    "fromName" TEXT,
    "snippet" TEXT NOT NULL,
    "body" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "geminiAnalysis" JSONB,
    "priority" TEXT NOT NULL DEFAULT 'low',
    "isSynced" BOOLEAN NOT NULL DEFAULT true,
    "isTaskified" BOOLEAN NOT NULL DEFAULT false,
    "isSharedToGroup" BOOLEAN NOT NULL DEFAULT false,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "lastSyncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "syncVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserEmail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "googleEventId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "location" TEXT,
    "isAllDay" BOOLEAN NOT NULL DEFAULT false,
    "color" TEXT,
    "timeZone" TEXT,
    "recurrence" TEXT,
    "isSynced" BOOLEAN NOT NULL DEFAULT true,
    "isSharedToGroup" BOOLEAN NOT NULL DEFAULT false,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "lastSyncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "syncVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncMetadata" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lastEmailSync" TIMESTAMP(3),
    "lastCalendarSync" TIMESTAMP(3),
    "autoSyncInterval" INTEGER NOT NULL DEFAULT 600,
    "autoSyncEnabled" BOOLEAN NOT NULL DEFAULT true,
    "totalEmails" INTEGER NOT NULL DEFAULT 0,
    "totalEvents" INTEGER NOT NULL DEFAULT 0,
    "totalTasks" INTEGER NOT NULL DEFAULT 0,
    "sharedEmails" INTEGER NOT NULL DEFAULT 0,
    "sharedEvents" INTEGER NOT NULL DEFAULT 0,
    "lastSyncError" TEXT,
    "lastSyncErrorAt" TIMESTAMP(3),
    "syncRetryCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SyncMetadata_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "syncType" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "itemsSynced" INTEGER NOT NULL DEFAULT 0,
    "itemsFailed" INTEGER NOT NULL DEFAULT 0,
    "duration" INTEGER NOT NULL,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserAdvice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "taskAdvice" TEXT,
    "taskAdviceUpdatedAt" TIMESTAMP(3),
    "lifeSupportAdvice" TEXT,
    "lifeSupportUpdatedAt" TIMESTAMP(3),
    "lastGeneratedAt" TIMESTAMP(3),
    "generationCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserAdvice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserEmail_userId_receivedAt_idx" ON "UserEmail"("userId", "receivedAt");

-- CreateIndex
CREATE INDEX "UserEmail_userId_isTaskified_idx" ON "UserEmail"("userId", "isTaskified");

-- CreateIndex
CREATE INDEX "UserEmail_userId_isSharedToGroup_idx" ON "UserEmail"("userId", "isSharedToGroup");

-- CreateIndex
CREATE INDEX "UserEmail_userId_isDeleted_idx" ON "UserEmail"("userId", "isDeleted");

-- CreateIndex
CREATE INDEX "UserEmail_userId_priority_idx" ON "UserEmail"("userId", "priority");

-- CreateIndex
CREATE UNIQUE INDEX "UserEmail_userId_gmailMessageId_key" ON "UserEmail"("userId", "gmailMessageId");

-- CreateIndex
CREATE INDEX "UserEvent_userId_startTime_idx" ON "UserEvent"("userId", "startTime");

-- CreateIndex
CREATE INDEX "UserEvent_userId_isSharedToGroup_idx" ON "UserEvent"("userId", "isSharedToGroup");

-- CreateIndex
CREATE INDEX "UserEvent_userId_isDeleted_idx" ON "UserEvent"("userId", "isDeleted");

-- CreateIndex
CREATE UNIQUE INDEX "UserEvent_userId_googleEventId_key" ON "UserEvent"("userId", "googleEventId");

-- CreateIndex
CREATE UNIQUE INDEX "SyncMetadata_userId_key" ON "SyncMetadata"("userId");

-- CreateIndex
CREATE INDEX "SyncLog_userId_createdAt_idx" ON "SyncLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "SyncLog_userId_status_idx" ON "SyncLog"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "UserAdvice_userId_key" ON "UserAdvice"("userId");

-- CreateIndex
CREATE INDEX "UserAdvice_userId_lastGeneratedAt_idx" ON "UserAdvice"("userId", "lastGeneratedAt");

-- AddForeignKey
ALTER TABLE "UserEmail" ADD CONSTRAINT "UserEmail_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserEvent" ADD CONSTRAINT "UserEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SyncMetadata" ADD CONSTRAINT "SyncMetadata_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SyncLog" ADD CONSTRAINT "SyncLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserAdvice" ADD CONSTRAINT "UserAdvice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Update EmailTask table to add userEmailId relation
ALTER TABLE "EmailTask" ADD COLUMN "userEmailId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "EmailTask_userEmailId_key" ON "EmailTask"("userEmailId");

-- AddForeignKey
ALTER TABLE "EmailTask" ADD CONSTRAINT "EmailTask_userEmailId_fkey" FOREIGN KEY ("userEmailId") REFERENCES "UserEmail"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Update GroupEmail table to add userEmailId relation
ALTER TABLE "GroupEmail" ADD COLUMN "userEmailId" TEXT;

-- AddForeignKey
ALTER TABLE "GroupEmail" ADD CONSTRAINT "GroupEmail_userEmailId_fkey" FOREIGN KEY ("userEmailId") REFERENCES "UserEmail"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Update GroupEvent table to add userEventId relation
ALTER TABLE "GroupEvent" ADD COLUMN "userEventId" TEXT;

-- AddForeignKey
ALTER TABLE "GroupEvent" ADD CONSTRAINT "GroupEvent_userEventId_fkey" FOREIGN KEY ("userEventId") REFERENCES "UserEvent"("id") ON DELETE SET NULL ON UPDATE CASCADE;
