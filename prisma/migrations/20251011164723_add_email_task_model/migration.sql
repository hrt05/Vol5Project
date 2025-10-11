-- CreateTable
CREATE TABLE "EmailTask" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gmailMessageId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "fromEmail" TEXT NOT NULL,
    "fromName" TEXT,
    "snippet" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "geminiAnalysis" JSONB,
    "hasDeadline" BOOLEAN NOT NULL DEFAULT false,
    "deadline" TIMESTAMP(3),
    "deadlineText" TEXT,
    "confidenceScore" DOUBLE PRECISION,
    "daysRemaining" INTEGER,
    "isOverdue" BOOLEAN NOT NULL DEFAULT false,
    "urgencyStatus" TEXT NOT NULL DEFAULT 'none',
    "priorityLevel" TEXT NOT NULL,
    "priorityLabel" TEXT NOT NULL,
    "isScheduled" BOOLEAN NOT NULL DEFAULT false,
    "calendarEventId" TEXT,
    "scheduledAt" TIMESTAMP(3),
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "analyzedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailTask_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmailTask_userId_isCompleted_idx" ON "EmailTask"("userId", "isCompleted");

-- CreateIndex
CREATE INDEX "EmailTask_userId_hasDeadline_deadline_idx" ON "EmailTask"("userId", "hasDeadline", "deadline");

-- CreateIndex
CREATE UNIQUE INDEX "EmailTask_userId_gmailMessageId_key" ON "EmailTask"("userId", "gmailMessageId");

-- AddForeignKey
ALTER TABLE "EmailTask" ADD CONSTRAINT "EmailTask_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
