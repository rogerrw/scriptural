UPDATE "users" SET "light_theme" = 'sumi-e' WHERE "light_theme" = 'paper';
ALTER TABLE "users" ALTER COLUMN "light_theme" SET DEFAULT 'sumi-e';
