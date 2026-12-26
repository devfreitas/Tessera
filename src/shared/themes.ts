// Temas visuais de campanha. O CSS de cada tema vive em src/board/styles/themes.css ([data-theme="<id>"]).

export interface ThemeInfo {
  id: string;
  label: string;
  tagline: string;
  /** cores da prévia: fundo, painel, destaque, destaque 2 */
  swatch: [string, string, string, string];
}

export const THEMES: readonly ThemeInfo[] = [
  {
    id: 'classic',
    label: 'Clássico',
    tagline: 'Dourado sóbrio, o visual original da Tessera.',
    swatch: ['#17181D', '#222329', '#C5A36A', '#D3B47E'],
  },
  {
    id: 'medieval',
    label: 'Medieval',
    tagline: 'Pergaminho, ferro e bronze de uma taverna antiga.',
    swatch: ['#1B1612', '#2A211A', '#C98B3C', '#E0A957'],
  },
  {
    id: 'cyberpunk',
    label: 'Cyberpunk',
    tagline: 'Neon ciano e magenta sobre a chuva da cidade.',
    swatch: ['#0A0B14', '#12142A', '#19F0E3', '#FF2E9A'],
  },
  {
    id: 'horror',
    label: 'Terror',
    tagline: 'Sépia desbotado, sombras longas e sangue seco.',
    swatch: ['#120F0E', '#1D1816', '#A8322D', '#C9A66B'],
  },
  {
    id: 'scifi',
    label: 'Ficção científica',
    tagline: 'Painéis frios e azul de hangar espacial.',
    swatch: ['#0A1018', '#111B2A', '#4DA3FF', '#8CC8FF'],
  },
  {
    id: 'western',
    label: 'Faroeste',
    tagline: 'Poeira, couro e pôr do sol no deserto.',
    swatch: ['#1E1610', '#2E2118', '#D2762E', '#E8A25A'],
  },
] as const;

export const DEFAULT_THEME = 'classic';
export const isThemeId = (v: unknown): v is string => typeof v === 'string' && THEMES.some((t) => t.id === v);
