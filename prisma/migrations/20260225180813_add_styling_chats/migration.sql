-- CreateTable
CREATE TABLE "styling_chats" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT,
    "messages" JSONB NOT NULL,
    "context" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "styling_chats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "styling_chats_user_id_idx" ON "styling_chats"("user_id");

-- CreateIndex
CREATE INDEX "styling_chats_created_at_idx" ON "styling_chats"("created_at" DESC);

-- AddForeignKey
ALTER TABLE "styling_chats" ADD CONSTRAINT "styling_chats_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
