export const COLS = 21;
export const ROWS = 12;
export const COND_OK = ['poison', 'dying', 'stun', 'fire', 'frost', 'sleep', 'blind', 'shield', 'bleed', 'fear', 'bound', 'bless'] as const;
/** nome de cada condição (a chave é o identificador gravado no token) */
export const COND_LABEL: Record<(typeof COND_OK)[number], string> = {
  poison: 'Envenenado', dying: 'Morrendo', stun: 'Atordoado', fire: 'Em chamas', frost: 'Congelado', sleep: 'Dormindo',
  blind: 'Cego', shield: 'Protegido', bleed: 'Sangrando', fear: 'Amedrontado', bound: 'Impedido', bless: 'Abençoado',
};
/** campanhas antigas gravavam a condição como emoji; estes são os identificadores antigos (em escape Unicode, para o código não ter emojis) */
const LEGACY_COND: Record<string, (typeof COND_OK)[number]> = {
  '\u{1F922}': 'poison',
  '\u{1F480}': 'dying',
  '\u{1F635}': 'stun',
  '\u{1F525}': 'fire',
  '\u2744\uFE0F': 'frost',
  '\u{1F634}': 'sleep',
  '\u{1F648}': 'blind',
  '\u{1F6E1}\uFE0F': 'shield',
  '\u{1FA78}': 'bleed',
  '\u{1F631}': 'fear',
  '\u26D3\uFE0F': 'bound',
  '\u2728': 'bless'
};
/** converte um identificador antigo (emoji) para o atual; o que já é atual passa direto */
export const migrateCond = (c: unknown): string => (typeof c === 'string' ? LEGACY_COND[c] ?? c : '');
export function migrateTokenConds(t: { conds?: string[]; condT?: Record<string, number> }): void {
  if (Array.isArray(t.conds)) t.conds = [...new Set(t.conds.map(migrateCond))].filter(c => (COND_OK as readonly string[]).includes(c));
  if (t.condT) {
    const n: Record<string, number> = {};
    for (const [k, v] of Object.entries(t.condT)) { const m = migrateCond(k); if ((COND_OK as readonly string[]).includes(m)) n[m] = v; }
    if (Object.keys(n).length) t.condT = n; else delete t.condT;
  }
  if (t.conds && !t.conds.length) delete t.conds;
}

export const DICE_SIDES = [4, 6, 8, 10, 12, 20] as const;

/** tamanho do mapa por cenário (em casas). Sem valor, vale o padrão 21×12 das campanhas antigas. */
export const MAP_MIN = 8, MAP_MAX = 60;
export const dimsOf = (s?: { cols?: number; rows?: number } | null): { cols: number; rows: number } => ({ cols: s?.cols || COLS, rows: s?.rows || ROWS });
export const clampDim = (n: unknown): number => Math.max(MAP_MIN, Math.min(MAP_MAX, Math.round(Number(n)) || MAP_MIN));

/** modelos de tamanho de mapa oferecidos na interface */
export const MAP_PRESETS = [
  { key: 'small', label: 'Pequena', cols: 21, rows: 12, hint: 'Uma cena de combate, uma imagem só' },
  { key: 'medium', label: 'Média', cols: 32, rows: 24, hint: 'Uma vila, uma masmorra' },
  { key: 'large', label: 'Grande', cols: 48, rows: 36, hint: 'Uma região para explorar, com zoom e minimapa' },
] as const;
export const presetOf = (cols: number, rows: number) => MAP_PRESETS.find(p => p.cols === cols && p.rows === rows);
