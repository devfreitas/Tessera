// SVG inline a partir dos ícones da biblioteca Lucide (para HTML montado em texto e para o React).
import type { IconNode } from 'lucide';

const attrs = (a: Record<string, string | number>): string =>
  Object.entries(a)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');

/** `size` em CSS (ex.: '1em'). Os nós vêm da biblioteca, nunca de entrada do usuário. */
export function iconSvg(node: IconNode, size = '1em', cls = ''): string {
  const body = (node[2] || []).map(([tag, at]) => `<${tag} ${attrs(at)}/>`).join('');
  return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-.14em">${body}</svg>`;
}
