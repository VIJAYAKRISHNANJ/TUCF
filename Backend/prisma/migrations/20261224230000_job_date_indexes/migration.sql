-- CreateIndex
CREATE INDEX "AppliedJob_userId_appliedAt_idx" ON "AppliedJob"("userId", "appliedAt");

-- CreateIndex
CREATE INDEX "SavedJob_userId_savedAt_idx" ON "SavedJob"("userId", "savedAt");

