// Ícones (Lucide) e animações das condições. No token e no servidor a condição continua sendo o emoji
// gravado (compatível com campanhas antigas); só a exibição no tabuleiro usa estes ícones.
import { Biohazard, Droplet, EyeOff, Flame, Ghost, Link, Moon, Shield, Skull, Snowflake, Sparkles, Tornado } from 'lucide';
import type { IconNode } from 'lucide';

interface CondArt { key: string; node: IconNode; color: string }

const ART: Record<string, CondArt> = {
  '🤢': { key: 'poison', node: Biohazard, color: '#8fd06a' },
  '💀': { key: 'dying', node: Skull, color: '#e8e2d4' },
  '😵': { key: 'stun', node: Tornado, color: '#f0c860' },
  '🔥': { key: 'fire', node: Flame, color: '#ff8a3d' },
  '❄️': { key: 'frost', node: Snowflake, color: '#8fd4ff' },
  '😴': { key: 'sleep', node: Moon, color: '#aab4ff' },
  '🙈': { key: 'blind', node: EyeOff, color: '#c9c2b4' },
  '🛡️': { key: 'shield', node: Shield, color: '#6fb4ff' },
  '🩸': { key: 'bleed', node: Droplet, color: '#e5483c' },
  '😱': { key: 'fear', node: Ghost, color: '#d7b8ff' },
  '⛓️': { key: 'bound', node: Link, color: '#b8b2a6' },
  '✨': { key: 'bless', node: Sparkles, color: '#ffd76a' },
};

const attrs = (a: Record<string, string | number>): string => Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ');

/** SVG pronto para innerHTML; `size` em CSS (ex.: '1em'). Emojis desconhecidos voltam como texto. */
export function condIcon(emoji: string): string {
  const a = ART[emoji];
  if (!a) return emoji.replace(/[&<>"]/g, '');
  const children = (a.node as unknown as [string, unknown, [string, Record<string, string | number>][]])[2] ?? [];
  const body = children.map(([tag, at]) => `<${tag} ${attrs(at)}/>`).join('');
  return `<svg class="cond-ic cond-${a.key}" style="color:${a.color}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
