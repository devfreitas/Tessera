// Modo desempenho: menos efeitos (auras, brilhos, névoa animada) para mapas grandes ou computadores mais simples.
// Automático em mapas com muitas casas; o botão de raio da barra de zoom força ligado/desligado.
import { COLS, ROWS } from '../state';

const KEY = 'tessera.lite';
const pref = (): boolean | null => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'on' ? true : v === 'off' ? false : null;
  } catch {
    return null;
  }
};
export const isLite = (): boolean => pref() ?? COLS * ROWS > 1000;
export function toggleLite(): boolean {
  const next = !isLite();
  try {
    localStorage.setItem(KEY, next ? 'on' : 'off');
  } catch {
    /* sem armazenamento */
  }
  return next;
}
export function applyLite(): void {
  const on = isLite();
  document.body.classList.toggle('lite', on);
  document.getElementById('liteBtn')?.classList.toggle('lt', on);
}
