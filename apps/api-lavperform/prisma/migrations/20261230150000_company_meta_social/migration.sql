CREATE TABLE "company_meta_social" (
    "companyId" TEXT NOT NULL,
    "schedulerTenantId" TEXT NOT NULL,
    "encryptedApiKey" TEXT NOT NULL,
    "connectionId" TEXT,
    "facebookPageId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_meta_social_pkey" PRIMARY KEY ("companyId")
);

ALTER TABLE "company_meta_social" ADD CONSTRAINT "company_meta_social_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
