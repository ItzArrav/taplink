-- CreateTable
CREATE TABLE "dish_photos" (
    "key" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'missing',
    "title" TEXT,
    "mime_type" TEXT,
    "data" BYTEA,
    "source" TEXT,
    "source_url" TEXT,
    "attribution" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dish_photos_pkey" PRIMARY KEY ("key")
);
