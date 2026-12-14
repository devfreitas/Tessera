# Política de segurança

## Reportando uma vulnerabilidade

**Não abra uma issue pública.** Use o recurso *Report a vulnerability* na aba **Security** deste repositório
(GitHub Private Vulnerability Reporting). Inclua:

- descrição e impacto;
- passos para reproduzir ou prova de conceito;
- versão/commit afetado.

Responderemos assim que possível e creditaremos quem reportar, se desejar.

## Escopo

Autenticação e sessões, autorização de campanhas (Mestre/Jogador), o protocolo WebSocket do tabuleiro e a
filtragem de informação oculta (peões escondidos, neblina).

## Limitações conhecidas (não são vulnerabilidades)

- A **imagem do cenário** é enviada inteira ao navegador dos jogadores; a neblina a oculta apenas visualmente.
  Não use o Tessera para esconder segredos que ficam dentro da imagem.
- Não há verificação de e-mail nem recuperação de senha por enquanto.
