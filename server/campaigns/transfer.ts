/** exportar e importar campanha: arquivo JSON portátil (cenários, peões, imagens, documentos e fichas) */
import type { Handout, Scene, Sheet, Token } from '../../src/shared/types';
import { COND_OK, clampDim, dimsOf, migrateCond } from '../../src/shared/constants';
import { DEFAULT_THEME, isThemeId } from '../../src/shared/themes';
import { MAX_SCENE_IMG, MAX_SCENES, MAX_TOKEN_IMG, MAX_TOKENS } from '../core/config';
import { sanitizeSheet } from '../table/sheet';
import { HANDOUT_MAX, HANDOUT_TEXT_MAX, HANDOUT_TITLE_MAX } from '../table/social';
import { type Room, uid } from '../table/room';
import { clamp, clean, okColor, okImg } from '../core/validate';

export const FILE_FORMAT = 'tessera-campaign';
export const FILE_VERSION = 1;
/** tamanho máximo do corpo aceito na importação (10 cenários com imagem + peões + documentos) */
export const IMPORT_LIMIT = '25mb';

export interface CampaignFile {
  format: typeof FILE_FORMAT;
  version: number;
  exportedAt: string;
  name: string;
  theme: string;
  current: string;
  scenes: Scene[];
  images: Record<string, string>;
  handouts: Handout[];
  sheets: Record<string, Sheet>;
}

export interface ImportedCampaign {
  name: string;
  theme: string;
  scenes: Scene[];
  current: string;
  handouts: Handout[];
  sheets: Record<string, Sheet>;
  images: Record<string, string>;
}

/** monta o arquivo de exportação a partir da sala (as imagens dos cenários vêm de `images`) */
export function buildExport(
  r: Pick<Room, 'scenes' | 'current' | 'handouts' | 'sheets'>,
  name: string,
  theme: string,
  images: Record<string, string>,
): CampaignFile {
  return {
    format: FILE_FORMAT,
    version: FILE_VERSION,
    exportedAt: new Date().toISOString(),
    name,
    theme,
    current: r.current,
    scenes: r.scenes.map((s) => ({ ...s, areas: undefined, tokens: s.tokens.filter((t) => !t.staged) })), // áreas são temporárias; personagens guardados na bandeja não vão
    images,
    handouts: r.handouts,
    sheets: r.sheets,
  };
}

const rec = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);

/**
 * Valida e reconstrói uma campanha vinda de arquivo. Nada é copiado às cegas: ids são regenerados,
 * donos dos peões e destinatários dos documentos são zerados (os jogadores são outros), e a iniciativa recomeça.
 * Lança Error com mensagem em português se o arquivo não for uma campanha Tessera.
 */
export function sanitizeImport(raw: unknown): ImportedCampaign {
  const d = rec(raw);
  if (d.format !== FILE_FORMAT) throw new Error('Este arquivo não é uma campanha do Tessera.');
  if (d.version !== FILE_VERSION) throw new Error('Versão do arquivo não suportada.');
  const rawScenes = list(d.scenes, MAX_SCENES).map(rec);
  if (!rawScenes.length) throw new Error('A campanha não tem nenhum cenário.');

  const rawImages = rec(d.images);
  const sceneIds = new Map<string, string>();
  const gids = new Map<string, string>(); // gid antigo (ou id) -> gid novo, mantém a mesma persona entre cenários
  const images: Record<string, string> = {};

  const scenes: Scene[] = rawScenes.map((rs, i) => {
    const id = uid();
    if (typeof rs.id === 'string') sceneIds.set(rs.id, id);
    const img = typeof rs.id === 'string' ? rawImages[rs.id] : undefined;
    if (okImg(img, MAX_SCENE_IMG)) images[id] = img;
    const { cols, rows } = rs.cols && rs.rows ? { cols: clampDim(rs.cols), rows: clampDim(rs.rows) } : dimsOf(null);
    const fog = [
      ...new Set(
        list(rs.fog, cols * rows)
          .map(Number)
          .filter((n) => Number.isInteger(n) && n >= 0 && n < cols * rows),
      ),
    ];
    const tokens: Token[] = list(rs.tokens, MAX_TOKENS)
      .map(rec)
      .map((t) => {
        const tid = uid();
        const oldKey = String(t.gid || t.id || tid);
        let gid = gids.get(oldKey);
        if (!gid) {
          gid = uid();
          gids.set(oldKey, gid);
        }
        const size = clamp(t.size, 1, 3) || 1;
        const tok: Token = {
          id: tid,
          gid,
          name: clean(t.name) || '?',
          color: okColor(t.color) ? t.color : '#e74c3c',
          col: clamp(t.col, 0, cols - size),
          row: clamp(t.row, 0, rows - size),
          size,
          owner: null,
          ownerName: null,
        };
        if (okImg(t.img, MAX_TOKEN_IMG)) tok.img = t.img;
        if (Number(t.maxHp) > 0 || t.hp != null) {
          tok.maxHp = clamp(t.maxHp ?? t.hp, 1, 9999);
          tok.hp = clamp(t.hp ?? tok.maxHp, -999, 9999);
        }
        if (Number(t.maxPe) > 0 || t.pe != null) {
          tok.maxPe = clamp(t.maxPe ?? t.pe, 1, 9999);
          tok.pe = clamp(t.pe ?? tok.maxPe, 0, 9999);
        }
        const conds = [
          ...new Set(
            list(t.conds, 12)
              .map(migrateCond)
              .filter((c): c is (typeof COND_OK)[number] => (COND_OK as readonly unknown[]).includes(c)),
          ),
        ];
        if (conds.length) tok.conds = conds;
        if (t.hidden === true) tok.hidden = true;
        return tok;
      });
    const sc: Scene = { id, name: clean(rs.name) || `Cenário ${i + 1}`, fog, tokens };
    if (cols !== 21 || rows !== 12) {
      sc.cols = cols;
      sc.rows = rows;
    }
    const portals = list(rs.portals, 30)
      .map(rec)
      .map((q) => ({
        id: uid(),
        name: clean(q.name) || 'Passagem',
        col: Number(q.col),
        row: Number(q.row),
        to: String(q.to ?? ''),
        tc: Number(q.tc),
        tr: Number(q.tr),
      }))
      .filter(
        (q) =>
          Number.isInteger(q.col) &&
          Number.isInteger(q.row) &&
          q.col >= 0 &&
          q.row >= 0 &&
          q.col < cols &&
          q.row < rows &&
          Number.isInteger(q.tc) &&
          Number.isInteger(q.tr) &&
          q.tc >= 0 &&
          q.tr >= 0,
      );
    if (portals.length) sc.portals = portals;
    const notes = String(rs.notes ?? '').slice(0, 16000);
    if (notes) sc.notes = notes;
    const handout = String(rs.handout ?? '').slice(0, HANDOUT_TEXT_MAX);
    if (handout) sc.handout = handout;
    return sc;
  });

  // os portais apontavam para ids antigos de cenário: remapeia e descarta os que ficaram sem destino
  for (const sc of scenes)
    if (sc.portals) {
      sc.portals = sc.portals.flatMap((q) => {
        const to = sceneIds.get(q.to),
          dst = scenes.find((x) => x.id === to);
        if (!dst || dst.id === sc.id) return [];
        const dd = dimsOf(dst);
        return [{ ...q, to: dst.id, tc: Math.min(q.tc, dd.cols - 1), tr: Math.min(q.tr, dd.rows - 1) }];
      });
      if (!sc.portals.length) delete sc.portals;
    }

  const sheets: Record<string, Sheet> = {};
  const rawSheets = rec(d.sheets);
  for (const [oldKey, gid] of gids)
    if (Object.hasOwn(rawSheets, oldKey)) sheets[gid] = sanitizeSheet(rawSheets[oldKey]);

  const handouts: Handout[] = list(d.handouts, HANDOUT_MAX)
    .map(rec)
    .flatMap((h) => {
      const title = String(h.title ?? '')
        .trim()
        .slice(0, HANDOUT_TITLE_MAX);
      const kind = h.kind === 'image' ? 'image' : 'text';
      if (!title) return [];
      if (kind === 'image' && !okImg(h.body, MAX_SCENE_IMG)) return [];
      const body = kind === 'image' ? String(h.body) : String(h.body ?? '').slice(0, HANDOUT_TEXT_MAX);
      // quem recebia era um jogador da campanha antiga: só o que era "todos" continua público
      return [{ id: uid(), title, kind, body, to: h.to === 'all' ? ('all' as const) : [], ts: Date.now() }];
    });

  const name = String(d.name ?? '')
    .trim()
    .slice(0, 80);
  return {
    name: name.length >= 2 ? name : 'Campanha importada',
    theme: isThemeId(d.theme) ? d.theme : DEFAULT_THEME,
    scenes,
    current: sceneIds.get(String(d.current)) ?? scenes[0].id,
    handouts,
    sheets,
    images,
  };
}
