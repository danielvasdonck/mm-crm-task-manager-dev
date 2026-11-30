-- CreateTable
CREATE TABLE "KnowledgeChatThread" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KnowledgeChatThread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KnowledgeChatMessage" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "citations" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KnowledgeChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KnowledgeChatThread_clientId_userId_updatedAt_idx" ON "KnowledgeChatThread"("clientId", "userId", "updatedAt");

-- CreateIndex
CREATE INDEX "KnowledgeChatMessage_threadId_createdAt_idx" ON "KnowledgeChatMessage"("threadId", "createdAt");

-- AddForeignKey
ALTER TABLE "KnowledgeChatThread" ADD CONSTRAINT "KnowledgeChatThread_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KnowledgeChatThread" ADD CONSTRAINT "KnowledgeChatThread_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KnowledgeChatMessage" ADD CONSTRAINT "KnowledgeChatMessage_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "KnowledgeChatThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;
