-- Tema visual por campanha
ALTER TABLE "campaigns" ADD COLUMN "theme" VARCHAR(24) NOT NULL DEFAULT 'classic';
