-- CreateTable
CREATE TABLE "AtsResult" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "matched" TEXT[],
    "missing" TEXT[],
    "related" JSONB NOT NULL DEFAULT '[]',
    "semantic" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AtsResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AtsResult_userId_createdAt_idx" ON "AtsResult"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "AtsResult" ADD CONSTRAINT "AtsResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

