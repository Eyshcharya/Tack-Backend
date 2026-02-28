-- AlterTable
ALTER TABLE "users" ADD COLUMN     "body_type" TEXT,
ADD COLUMN     "fashion_interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "height" INTEGER;
