import type React from 'react';
import { DEFAULT_THEME, THEMES } from '../../shared/themes';

export const themeOf = (id?: string) => THEMES.find((t) => t.id === (id || DEFAULT_THEME)) ?? THEMES[0];

/** variáveis CSS do tema da campanha: fundo, painel, destaque e a cor do destaque usada em texto */
export function themeStyle(id?: string): React.CSSProperties {
  const theme = themeOf(id);
  const [bg, panel, acc, acc2] = theme.swatch;
  const horror = theme.id === 'horror'; // vermelho escuro não tem contraste como texto
  return {
    '--t-bg': bg,
    '--t-panel': panel,
    '--t-acc': acc,
    '--t-acc2': acc2,
    '--t-ink': horror ? '#e8857c' : acc,
    '--t-on-acc': horror ? '#fff3ec' : '#141315',
  } as React.CSSProperties;
}
