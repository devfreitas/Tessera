import crypto from 'node:crypto';
import type { DieGroup } from '../../src/shared/types';

export interface RollResult {
  total: number;
  detail: string;
  dice: DieGroup[];
  mod: number;
}

/** Interpreta e rola expressões como 1d20+5, 2d6+3, 2d20kh1, 4d6kl3-1. Devolve null se for inválida. */
export function rollDice(expr: unknown): RollResult | null {
  const s = String(expr ?? '')
    .toLowerCase()
    .replace(/\s+/g, '');
  if (!s || s.length > 60) return null;
  const re = /([+-]?)(?:(\d*)d(\d+)(?:k([hl])(\d+))?|(\d+))/y;
  let i = 0,
    total = 0,
    terms = 0,
    mod = 0;
  const parts: string[] = [],
    dice: DieGroup[] = [];
  while (i < s.length) {
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m || m.index !== i) return null;
    i = re.lastIndex;
    if (++terms > 10 || (parts.length && !m[1])) return null;
    const sign: 1 | -1 = m[1] === '-' ? -1 : 1;
    const pre = sign < 0 ? '-' : parts.length ? '+' : '';
    if (m[3]) {
      const n = m[2] === '' ? 1 : +m[2],
        sides = +m[3];
      if (n < 1 || n > 50 || sides < 2 || sides > 1000) return null;
      const rolls = Array.from({ length: n }, () => crypto.randomInt(1, sides + 1));
      let kept = rolls.map((_, x) => x);
      if (m[4]) {
        const k = +m[5];
        if (k < 1 || k > n) return null;
        kept = [...kept].sort((a, b) => (m[4] === 'h' ? rolls[b] - rolls[a] : rolls[a] - rolls[b])).slice(0, k);
      }
      total += sign * kept.reduce((a, x) => a + rolls[x], 0);
      dice.push({ sides, rolls, kept, sign });
      parts.push(`${pre}${n}d${sides}${m[4] ? 'k' + m[4] + m[5] : ''}[${rolls.join(',')}]`);
    } else {
      const v = +m[6];
      total += sign * v;
      mod += sign * v;
      parts.push(pre + v);
    }
  }
  return { total, detail: parts.join(' '), dice, mod };
}
