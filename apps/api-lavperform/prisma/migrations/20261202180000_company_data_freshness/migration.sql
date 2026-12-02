-- Hora em que a última informação chegou, uma linha por empresa.
CREATE TABLE "company_data_freshness" (
    "companyId" TEXT NOT NULL,
    "lastReceivedAt" TIMESTAMP(3) NOT NULL,
    "lastPartnerId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_data_freshness_pkey" PRIMARY KEY ("companyId")
);

ALTER TABLE "company_data_freshness" ADD CONSTRAINT "company_data_freshness_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "company_data_freshness" ADD CONSTRAINT "company_data_freshness_lastPartnerId_fkey" FOREIGN KEY ("lastPartnerId") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE CASCADE;
