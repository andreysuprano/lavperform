CREATE TABLE "company_google_business" (
    "companyId" TEXT NOT NULL,
    "gmbTenantId" TEXT NOT NULL,
    "encryptedApiKey" TEXT NOT NULL,
    "connectionId" TEXT,
    "locationId" TEXT,
    "adsCustomerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_google_business_pkey" PRIMARY KEY ("companyId")
);

ALTER TABLE "company_google_business" ADD CONSTRAINT "company_google_business_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
