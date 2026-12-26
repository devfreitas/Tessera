// Ícones (Lucide) e animações das condições. No token e no servidor a condição é um identificador de texto
// (poison, fire…); campanhas antigas, que gravavam emoji, são convertidas no servidor ao carregar.
import {
  Biohazard,
  Droplet,
  EyeOff,
  Flame,
  Ghost,
  Link,
  Moon,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Tornado,
} from 'lucide';
import type { IconNode } from 'lucide';

interface CondArt {
  key: string;
  node: IconNode;
  color: string;
}

const ART: Record<string, CondArt> = {
  poison: { key: 'poison', node: Biohazard, color: '#8fd06a' },
  dying: { key: 'dying', node: Skull, color: '#e8e2d4' },
  stun: { key: 'stun', node: Tornado, color: '#f0c860' },
  fire: { key: 'fire', node: Flame, color: '#ff8a3d' },
  frost: { key: 'frost', node: Snowflake, color: '#8fd4ff' },
  sleep: { key: 'sleep', node: Moon, color: '#aab4ff' },
  blind: { key: 'blind', node: EyeOff, color: '#c9c2b4' },
  shield: { key: 'shield', node: Shield, color: '#6fb4ff' },
  bleed: { key: 'bleed', node: Droplet, color: '#e5483c' },
  fear: { key: 'fear', node: Ghost, color: '#d7b8ff' },
  bound: { key: 'bound', node: Link, color: '#b8b2a6' },
  bless: { key: 'bless', node: Sparkles, color: '#ffd76a' },
};

const attrs = (a: Record<string, string | number>): string =>
  Object.entries(a)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');

/** SVG pronto para innerHTML; `size` em CSS (ex.: '1em'). Identificadores desconhecidos voltam como texto. */
export function condIcon(emoji: string): string {
  const a = ART[emoji];
  if (!a) return emoji.replace(/[&<>"]/g, '');
  const children = (a.node as unknown as [string, unknown, [string, Record<string, string | number>][]])[2] ?? [];
  const body = children.map(([tag, at]) => `<${tag} ${attrs(at)}/>`).join('');
  return `<svg class="cond-ic cond-${a.key}" style="color:${a.color}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export const condKey = (emoji: string): string => ART[emoji]?.key ?? 'x';
export const condColor = (emoji: string): string => ART[emoji]?.color ?? '#ddd';

/** Selo de condição no token: círculo colorido com o ícone e, se houver, as rodadas restantes. */
export function condChip(emoji: string, label: string, left?: number): string {
  const t = left ? `<b class="ct">${left}</b>` : '';
  return `<i class="cbadge cb-${condKey(emoji)}" style="--cc:${condColor(emoji)}" title="${label}${left ? ` · ${left} ${left === 1 ? 'rodada' : 'rodadas'}` : ''}">${condIcon(emoji)}${t}</i>`;
}

const FX_N = 4; // partículas por efeito
/** Aura animada em volta do token enquanto as condições estão ativas (máx. 3 efeitos de uma vez). */
export function condAura(conds: string[]): string {
  const keys = conds
    .map(condKey)
    .filter((k) => k !== 'x')
    .slice(0, 3);
  if (!keys.length) return '';
  return `<span class="cfxw" aria-hidden="true">${keys.map((k) => `<span class="cfx cfx-${k}">${'<i></i>'.repeat(FX_N)}</span>`).join('')}</span>`;
}
