/** fichas de personagem: saneamento e handlers (GM e dono do peão) */
import type { ClientMsg, Sheet, Token } from '../../src/shared/types';
import { canControl, send } from './net';
import { type Client, type Room, save, sceneTokens } from './room';

const txt = (s: unknown, max: number): string =>
  String(s ?? '')
    .slice(0, max)
    .trim();
const num = (n: unknown, a: number, b: number): number => Math.max(a, Math.min(b, Math.trunc(Number(n)) || 0));

export const DEFAULT_ATTRS = ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'];
export const SHEET_LIMITS = { attrs: 12, skills: 30, items: 40, notes: 2000 } as const;

export const emptySheet = (): Sheet => ({
  cls: '',
  level: 1,
  attrs: DEFAULT_ATTRS.map((name) => ({ name, value: 10 })),
  skills: [],
  items: [],
  notes: '',
});

const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** nunca confiamos no que chega: limita tamanhos, tipos e quantidades */
export function sanitizeSheet(raw: unknown): Sheet {
  const d = obj(raw);
  return {
    cls: txt(d.cls, 40),
    level: num(d.level, 0, 99),
    attrs: arr(d.attrs, SHEET_LIMITS.attrs)
      .map(obj)
      .map((a) => ({ name: txt(a.name, 16), value: num(a.value, -99, 99) }))
      .filter((a) => a.name),
    skills: arr(d.skills, SHEET_LIMITS.skills)
      .map(obj)
      .map((a) => ({ name: txt(a.name, 30), bonus: num(a.bonus, -99, 99) }))
      .filter((a) => a.name),
    items: arr(d.items, SHEET_LIMITS.items)
      .map(obj)
      .map((a) => ({ name: txt(a.name, 40), qty: num(a.qty, 0, 9999), note: txt(a.note, 120) }))
      .filter((a) => a.name),
    notes: String(d.notes ?? '').slice(0, SHEET_LIMITS.notes),
  };
}

const sheetKey = (t: Token): string => t.gid || t.id;

export function handleSheet(r: Room, ws: Client, m: Extract<ClientMsg, { type: 'sheetGet' | 'sheetSave' }>): void {
  const t = sceneTokens(r).find((x) => x.id === m.id);
  if (!t || !canControl(ws, t)) return;
  const k = sheetKey(t);
  if (m.type === 'sheetSave') {
    if (!m.sheet || typeof m.sheet !== 'object') return;
    r.sheets[k] = sanitizeSheet(m.sheet);
    save(r);
  }
  const sheet = r.sheets[k] || null;
  // quem pode editar (Mestre e dono) recebe a ficha atualizada
  for (const c of r.clients)
    if (c.readyState === 1 && canControl(c, t)) {
      if (m.type === 'sheetSave' || c === ws) send(c, { type: 'sheet', id: t.id, sheet, name: t.name });
    }
}
