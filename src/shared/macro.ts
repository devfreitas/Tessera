/** regras puras das macros de rolagem (usadas pelo cliente e pelos testes) */

export const MACRO_LIMITS = { count: 30, name: 30, expr: 60 } as const;

const TERM = /([+-]?)(?:(\d*)d(\d+)(?:k([hl])(\d+))?|(\d+))/y;

/** espelha a gramática de server/table/dice.ts (rollDice) sem rolar nada; o servidor continua sendo quem decide */
export function isValidExpr(raw: string): boolean {
  const s = String(raw ?? '')
    .toLowerCase()
    .replace(/\s+/g, '');
  if (!s || s.length > MACRO_LIMITS.expr) return false;
  let i = 0,
    terms = 0,
    parts = 0;
  while (i < s.length) {
    TERM.lastIndex = i;
    const m = TERM.exec(s);
    if (!m || m.index !== i) return false;
    i = TERM.lastIndex;
    if (++terms > 10 || (parts && !m[1])) return false;
    parts++;
    if (m[3]) {
      const n = m[2] === '' ? 1 : +m[2],
        sides = +m[3];
      if (n < 1 || n > 50 || sides < 2 || sides > 1000) return false;
      if (m[4] && (+m[5] < 1 || +m[5] > n)) return false;
    }
  }
  return true;
}

/**
 * Soma `delta` ao bônus fixo no fim da fórmula: "1d20+5" +1 → "1d20+6"; "1d20-1" +1 → "1d20";
 * "2d6" +2 → "2d6+2". Se o resultado ficar inválido ou comprido demais, devolve a fórmula original.
 */
export function bumpExpr(expr: string, delta: number): string {
  const s = expr.replace(/\s+/g, '');
  const m = /([+-]\d+)$/.exec(s);
  const head = m ? s.slice(0, m.index) : s;
  const next = (m ? Number(m[1]) : 0) + delta;
  if (!head) return expr;
  const out = head + (next === 0 ? '' : next > 0 ? `+${next}` : String(next));
  return isValidExpr(out) ? out : expr;
}
