-- CreateEnum
CREATE TYPE "InquiryCategory" AS ENUM ('GENERAL', 'BUG', 'FEATURE', 'ACCOUNT', 'OTHER');

-- CreateEnum
CREATE TYPE "InquiryStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- CreateTable
CREATE TABLE "support_inquiries" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "category" "InquiryCategory" NOT NULL,
    "message" TEXT NOT NULL,
    "status" "InquiryStatus" NOT NULL DEFAULT 'OPEN',
    "admin_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "support_inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "support_inquiries_user_id_idx" ON "support_inquiries"("user_id");

-- CreateIndex
CREATE INDEX "support_inquiries_status_idx" ON "support_inquiries"("status");

-- CreateIndex
CREATE INDEX "support_inquiries_category_idx" ON "support_inquiries"("category");

-- CreateIndex
CREATE INDEX "support_inquiries_created_at_idx" ON "support_inquiries"("created_at" DESC);

-- AddForeignKey
ALTER TABLE "support_inquiries" ADD CONSTRAINT "support_inquiries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
