-- CreateTable
CREATE TABLE "CustomTaskBoard" (
    "id" TEXT NOT NULL DEFAULT 'shared',
    "lists" JSONB NOT NULL DEFAULT '[]',
    "revision" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomTaskBoard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomTaskListPermission" (
    "listId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "canCreateActivities" BOOLEAN NOT NULL DEFAULT false,
    "canEditActivities" BOOLEAN NOT NULL DEFAULT false,
    "canDeleteActivities" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomTaskListPermission_pkey" PRIMARY KEY ("listId", "userId")
);

-- CreateIndex
CREATE INDEX "CustomTaskListPermission_userId_idx" ON "CustomTaskListPermission"("userId");

-- AddForeignKey
ALTER TABLE "CustomTaskListPermission" ADD CONSTRAINT "CustomTaskListPermission_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
