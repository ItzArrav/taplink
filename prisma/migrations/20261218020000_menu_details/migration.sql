-- AlterTable
ALTER TABLE "menu_items"
ADD COLUMN "dietary" TEXT,
ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
