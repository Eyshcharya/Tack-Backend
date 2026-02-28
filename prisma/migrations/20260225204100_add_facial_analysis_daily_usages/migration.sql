-- CreateTable
CREATE TABLE "facial_analysis_daily_usages" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "usage_date" TIMESTAMP(3) NOT NULL,
    "success_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "facial_analysis_daily_usages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "facial_analysis_daily_usages_user_id_usage_date_key" ON "facial_analysis_daily_usages"("user_id", "usage_date");

-- CreateIndex
CREATE INDEX "facial_analysis_daily_usages_user_id_usage_date_idx" ON "facial_analysis_daily_usages"("user_id", "usage_date");

-- AddForeignKey
ALTER TABLE "facial_analysis_daily_usages" ADD CONSTRAINT "facial_analysis_daily_usages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
