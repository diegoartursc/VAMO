-- CreateIndex
CREATE UNIQUE INDEX "reviews_travelerId_itineraryId_key" ON "reviews"("travelerId", "itineraryId");

-- CreateIndex
CREATE UNIQUE INDEX "faq_answers_questionId_key" ON "faq_answers"("questionId");

