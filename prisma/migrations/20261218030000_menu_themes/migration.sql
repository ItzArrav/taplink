-- AlterTable
ALTER TABLE "venues"
ADD COLUMN "menu_theme" TEXT NOT NULL DEFAULT 'classic',
ADD COLUMN "accent_color" TEXT NOT NULL DEFAULT 'forest',
ADD COLUMN "card_style" TEXT NOT NULL DEFAULT 'classic';
