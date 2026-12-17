# Créditos e licenças de mídia

## Animações dos dados

`public/dados/d4.mp4`, `d6.mp4`, `d8.mp4`, `d10.mp4`, `d12.mp4` e `d20.mp4` (usados em `src/board/dice-fx.ts`)
foram **gerados com IA no Google Flow (modelo Veo)** e depois recortados (2 s, 1280×720) e recodificados.

- Os vídeos originais do Flow trazem a marca d'água invisível **SynthID** do Google, que identifica conteúdo
  gerado por IA. Não a remova nem tente ocultá-la.
- Esses vídeos são distribuídos junto com o código sob a mesma licença do projeto (MIT), na medida em que os
  [termos do Google](https://policies.google.com/terms) e a [política de uso proibido de IA generativa](https://policies.google.com/terms/generative-ai/use-policy)
  permitem. Quem reutilizar este repositório é responsável por respeitar esses termos.
- Por serem gerados por IA, a proteção por direito autoral desses vídeos pode ser limitada ou inexistente,
  dependendo da jurisdição.

Para trocar os vídeos, mantenha os nomes `d{lados}.mp4` em `public/dados/`. Se um vídeo falhar ao carregar, a
rolagem continua funcionando normalmente, só sem a animação.

## Paisagens da landing e do banner da Home

As três paisagens do herói da landing, da faixa final da landing e do banner da Home vêm do
[Unsplash](https://unsplash.com/license) (licença Unsplash) e são carregadas direto de `images.unsplash.com`
(veja `portal.css`). Por isso a política de segurança do servidor (`imgSrc` em `server/index.ts`) libera esse
endereço. Para hospedar as imagens você mesmo, baixe-as para `public/`, troque as URLs em `portal.css` e
remova `https://images.unsplash.com` do `imgSrc`.

As aquarelas dos cards de campanha ficam em `public/temas/` (uma por tema).
