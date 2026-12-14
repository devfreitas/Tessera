-- Data e duração da última sessão jogada (gravadas ao finalizar a sessão)
ALTER TABLE "campaigns" ADD COLUMN "lastSessionAt" TIMESTAMP(3), ADD COLUMN "lastSessionSecs" INTEGER;
