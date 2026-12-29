ALTER TABLE "company_google_business" ADD COLUMN "reviewAgentEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "company_google_business" ADD COLUMN "reviewAgentTone" TEXT;
ALTER TABLE "company_google_business" ADD COLUMN "reviewAgentEnabledAt" TIMESTAMP(3);

CREATE TABLE "google_review_decision" (
    "companyId" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "google_review_decision_pkey" PRIMARY KEY ("companyId","reviewId")
);

ALTER TABLE "google_review_decision" ADD CONSTRAINT "google_review_decision_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "company_google_business"("companyId") ON DELETE CASCADE ON UPDATE CASCADE;
