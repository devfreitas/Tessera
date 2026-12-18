-- Configurações da mesa por campanha (quais ferramentas ficam disponíveis). Nulo = tudo ligado.
ALTER TABLE "campaigns" ADD COLUMN "settings" JSONB;
