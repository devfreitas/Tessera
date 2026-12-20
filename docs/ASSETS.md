# Créditos e licenças de mídia

## Dados

A rolagem dos dados é desenhada em 3D com `three` e `cannon-es` (ambos MIT), sem vídeos nem imagens externas.
Os ícones dos dados (`src/board/diceIcons.ts`) são SVGs próprios do projeto.

## Paisagens da landing e do banner da Home

As três paisagens do herói da landing, da faixa final da landing e do banner da Home vêm do
[Unsplash](https://unsplash.com/license) (licença Unsplash) e são carregadas direto de `images.unsplash.com`
(veja `portal.css`). Por isso a política de segurança do servidor (`imgSrc` em `server/index.ts`) libera esse
endereço. Para hospedar as imagens você mesmo, baixe-as para `public/`, troque as URLs em `portal.css` e
remova `https://images.unsplash.com` do `imgSrc`.

As aquarelas dos cards de campanha ficam em `public/temas/` (uma por tema).
