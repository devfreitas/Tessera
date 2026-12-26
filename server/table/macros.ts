/** macros de rolagem: cada jogador tem as suas, por campanha (guardadas no estado da sala) */
import type { ClientMsg, Macro } from '../../src/shared/types';
import { MACRO_LIMITS } from '../../src/shared/macro';
import { rollDice } from './dice';
import { send } from './net';
import { type Client, type Room, save, uid } from './room';

const MAX_OWNERS = 100;

/** nunca confiamos no cliente: limita quantidade/tamanho e só aceita fórmulas que o servidor consegue rolar */
export function sanitizeMacros(raw: unknown, newId: () => string = uid): Macro[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Macro[] = [];
  for (const m of raw.slice(0, MACRO_LIMITS.count)) {
    const o = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
    const name = String(o.name ?? '')
      .trim()
      .slice(0, MACRO_LIMITS.name);
    const expr = String(o.expr ?? '')
      .replace(/\s+/g, '')
      .slice(0, MACRO_LIMITS.expr);
    if (!name || !rollDice(expr)) continue;
    let id = typeof o.id === 'string' && o.id.length <= 40 ? o.id : '';
    if (!id || seen.has(id)) id = newId();
    seen.add(id);
    out.push({ id, name, expr });
  }
  return out;
}

export function sendMacrosTo(r: Room, ws: Client): void {
  send(ws, { type: 'macros', macros: r.macros[ws.pidHash] || [] });
}

export function handleMacros(r: Room, ws: Client, m: Extract<ClientMsg, { type: 'macrosSave' }>): void {
  if (!r.macros[ws.pidHash] && Object.keys(r.macros).length >= MAX_OWNERS) return;
  const list = sanitizeMacros(m.macros);
  if (list.length) r.macros[ws.pidHash] = list;
  else delete r.macros[ws.pidHash];
  save(r);
  // todas as abas/dispositivos da mesma pessoa recebem a lista nova
  for (const c of r.clients) if (c.pidHash === ws.pidHash) sendMacrosTo(r, c);
}
