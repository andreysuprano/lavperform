-- CreateTable
CREATE TABLE "WhatsappInstanceShare" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "whatsappInstanceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsappInstanceShare_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WhatsappInstanceShare_companyId_key" ON "WhatsappInstanceShare"("companyId");

-- CreateIndex
CREATE INDEX "WhatsappInstanceShare_whatsappInstanceId_idx" ON "WhatsappInstanceShare"("whatsappInstanceId");

-- AddForeignKey
ALTER TABLE "WhatsappInstanceShare" ADD CONSTRAINT "WhatsappInstanceShare_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsappInstanceShare" ADD CONSTRAINT "WhatsappInstanceShare_whatsappInstanceId_fkey" FOREIGN KEY ("whatsappInstanceId") REFERENCES "WhatsappInstance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
