import { COLS as C, ROWS as R_, DICE_SIDES } from '../shared/constants';
import type { ClientMsg, Initiative, SceneInfo, Token } from '../shared/types';
import { ls } from './dom';

/** tamanho do mapa do cenário atual (variável por cenário; os importadores enxergam o valor atualizado) */
export let COLS = C,
  ROWS = R_;
export function setGridSize(c: number, r: number): boolean {
  if (c === COLS && r === ROWS) return false;
  COLS = c;
  ROWS = r;
  return true;
}
/** A, B, … Z, AA, AB, … para mapas com mais de 26 colunas */
export const letter = (i: number): string =>
  (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
export const DICE = DICE_SIDES;

/** código da partida (?sala=CODIGO) */
export const sala = new URLSearchParams(location.search).get('sala') || '';

export interface BoardState {
  master: boolean;
  me: string | null;
  campaignId: string | null;
  userId: string | null;
  scenes: SceneInfo[];
  current: string | null;
  tokens: Token[];
  init: Initiative;
}
/** estado que vem do servidor */
export const S: BoardState = {
  master: false,
  me: null,
  campaignId: null,
  userId: null,
  scenes: [],
  current: null,
  tokens: [],
  init: { list: [], turnId: null, round: 1 },
};

export type Mode = 'move' | 'ruler' | 'areas' | 'fog' | 'portals';
export interface LogEntry {
  time: string;
  type: string;
  actor: string;
  detail: string;
}

/** estado só do navegador (ferramenta ativa, conexão, relatório da sessão…) */
export const RT = {
  ws: null as WebSocket | null,
  mode: 'move' as Mode,
  fogSet: new Set<number>(),
  pendingImg: null as string | null,
  menuId: null as string | null,
  /** peões selecionados (só no navegador) para mover em grupo */
  sel: new Set<string>(),
  sessionActive: false,
  sessionLog: [] as LogEntry[],
};

export const send = (m: ClientMsg): void => {
  if (RT.ws && RT.ws.readyState === 1) RT.ws.send(JSON.stringify(m));
};

export const tokOf = (id: string | null | undefined) => S.tokens.find((t) => t.id === id);
export const curScene = () => S.scenes.find((x) => x.id === S.current);
export const canControl = (t: Token) => S.master || !t.owner || t.owner === S.me;
export type IdentityMode = 'character' | 'player';

export function getPlayerAccountName(): string {
  const winName = (window as unknown as { __TESSERA_USER_NAME?: string }).__TESSERA_USER_NAME;
  const stored = ls.get('tessera:userName');
  return (winName || stored || '').trim().slice(0, 24);
}

export function getIdentityMode(): IdentityMode {
  const saved = ls.get('idMode:' + sala);
  return saved === 'player' ? 'player' : 'character';
}

export function setIdentityMode(mode: IdentityMode): void {
  ls.set('idMode:' + sala, mode);
}

export const pname = (): string => {
  const playerName = getPlayerAccountName();
  const charName = S.tokens.find((t) => t.owner === S.me)?.name?.trim() || '';
  const mode = getIdentityMode();
  if (mode === 'player') {
    return (playerName || charName || (S.master ? 'Mestre' : 'Jogador')).slice(0, 24);
  }
  return (charName || playerName || (S.master ? 'Mestre' : 'Jogador')).slice(0, 24);
};

/** id local do navegador (mantido para compatibilidade com o link da sala) */
export const pid = (() => {
  const v = ls.get('pid') || (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
  ls.set('pid', v);
  return v;
})();
