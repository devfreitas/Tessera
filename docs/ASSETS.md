# Créditos e licenças de mídia

## Dados

A rolagem dos dados é desenhada em 3D com `three` e `cannon-es` (ambos MIT), sem vídeos nem imagens externas.
Os ícones dos dados (`src/board/dice/diceIcons.ts`) são SVGs próprios do projeto.

## Imagens

| Arquivo                         | Onde aparece                                            |
| ------------------------------- | ------------------------------------------------------- |
| `public/cenas/tessera-hero.jpg` | topo da página inicial, fundo do login e prévia de link |
| `public/cenas/hero.jpg`         | fundo da lista de campanhas                             |
| `public/temas/<tema>.jpg`       | cards de campanha e seção Temas (uma por tema)          |

A paisagem do fim da página inicial vem do [Unsplash](https://unsplash.com/license) (licença Unsplash) e é carregada
direto de `images.unsplash.com` (veja `.tl-close` em `src/styles/public.css`). Por isso a política de segurança do
servidor (`imgSrc` em `server/index.ts`) libera esse endereço. Para hospedar a imagem você mesmo, baixe-a para
`public/`, troque a URL no CSS e remova `https://images.unsplash.com` do `imgSrc`.
