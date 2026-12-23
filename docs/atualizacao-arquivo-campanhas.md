# Atualização: arquivo de campanhas

Esta versão adiciona o arquivo compartilhado de cada campanha, com capítulos da história, personagens e galeria de imagens. Os registros ficam associados à campanha e ao autor no PostgreSQL.

## Aplicar em um ambiente já configurado

1. Instale as dependências: `npm ci`.
2. Aplique a migração do banco: `npx prisma migrate deploy`.
3. Valide os tipos: `npm run typecheck`.
4. Gere os artefatos: `npm run build`.

A migração `5_campaign_archive` cria a tabela `campaign_archive_entries` e o enum `CampaignArchiveKind`. Não remova as migrações anteriores.

## Permissões do arquivo

- Mestre: cria, edita e remove capítulos da história; também pode moderar personagens e imagens.
- Jogadores: criam publicações de personagens e imagens e podem editar ou remover suas próprias publicações.
- Todos os participantes da campanha podem consultar o arquivo.

As imagens da galeria e dos retratos são redimensionadas e comprimidas no navegador antes de serem armazenadas. O atalho dentro do painel **Documentos** do Board abre o arquivo da mesma campanha.

## Configuração local

Copie `.env.example` para `.env` e preencha os valores do seu ambiente. Nunca publique o arquivo `.env`.
