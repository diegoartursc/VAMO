-- CreateIndex
CREATE UNIQUE INDEX "review_responses_reviewId_key" ON "review_responses"("reviewId");

-- CreateIndex
CREATE INDEX "notifications_travelerId_createdAt_idx" ON "notifications"("travelerId", "createdAt");

-- CreateIndex
CREATE INDEX "notifications_travelerId_read_idx" ON "notifications"("travelerId", "read");

