ALTER TABLE "users" ADD COLUMN "light_theme" TEXT NOT NULL DEFAULT 'paper';
ALTER TABLE "users" ADD COLUMN "dark_theme" TEXT NOT NULL DEFAULT 'dark';
ALTER TABLE "users" ADD COLUMN "view_mode" TEXT NOT NULL DEFAULT 'dark';
