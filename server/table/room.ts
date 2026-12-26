import { migrateTokenConds } from '../../src/shared/constants';
import crypto from 'node:crypto';
import type WebSocket from 'ws';
import type { ChatMsg, Handout, Initiative, Macro, RollEntry, Scene, Sheet, Token } from '../../src/shared/types';
import type { CampaignSettings } from '../../src/shared/settings';
import { IMG, KEY, store } from '../core/store';

export type Role = 'GM' | 'PLAYER';
/** estado de cada conexão: quem é (sessão HTTP), papel na partida e o que já foi enviado */
interface ClientState {
  userId: string;
  displayName: string;
  role: Role;
  pidHash: string;
  visKey?: string;
  lastPing?: number;
  lastChat?: number;
  /** controle de fluxo de mensagens recebidas (ver allowMessage em net.ts) */
  msgWindowStart?: number;
  msgCount?: number;
  strikes?: number;
}
export type Client = WebSocket & ClientState;

export type UndoAction =
  | { t: 'move'; id: string; col: number; row: number }
  | { t: 'fog'; sid: string; fog: number[] }
  | { t: 'hp'; id: string; hp?: number; maxHp?: number }
  | { t: 'pe'; id: string; pe?: number; maxPe?: number };
type UndoEntry = UndoAction & { actor: string };

export interface Room {
  name: string;
  clients: Set<Client>;
  scenes: Scene[];
  current: string;
  tokens: Token[]; // legado (antes dos peões ficarem por cenário)
  init: Initiative;
  images: Map<string, string | null>;
  saveT: NodeJS.Timeout | null;
  undo: UndoEntry[];
  rolls: RollEntry[];
  chat: ChatMsg[]; // só na memória (não é gravado)
  handouts: Handout[];
  /** fichas por personagem (chave = gid ou id do peão) */
  sheets: Record<string, Sheet>;
  /** macros de rolagem por jogador (chave = pidHash) */
  macros: Record<string, Macro[]>;
  sessionActive?: boolean;
  /** instante (ms) em que a sessão atual começou; só na memória */
  sessionStartedAt?: number;
  /** quem passou pela sessão atual (recebe o e-mail de feedback ao final); só na memória */
  sessionUsers?: Set<string>;
  /** tema visual da campanha (espelho do banco, para novas conexões) */
  theme?: string;
  /** ferramentas ligadas/desligadas (espelho do banco) */
  settings?: CampaignSettings;
  /** sala encerrada (campanha excluída): nada mais deve ser gravado */
  closed?: boolean;
  ready: Promise<void>;
}

export const uid = () => crypto.randomUUID();
export const rooms = new Map<string, Room>();

export const sceneOf = (r: Room): Scene => r.scenes.find((s) => s.id === r.current)!;
export const sceneTokens = (r: Room): Token[] => sceneOf(r).tokens;

export function getRoom(name: string): Room {
  const existing = rooms.get(name);
  if (existing) return existing;
  const r: Room = {
    name,
    clients: new Set(),
    scenes: [],
    current: '',
    tokens: [],
    init: { list: [], turnId: null, round: 1 },
    images: new Map(),
    saveT: null,
    undo: [],
    rolls: [],
    chat: [],
    handouts: [],
    sheets: {},
    macros: {},
    ready: Promise.resolve(),
  };
  r.ready = load(r);
  rooms.set(name, r);
  return r;
}

async function load(r: Room): Promise<void> {
  try {
    const raw = await store.get(KEY(r.name));
    if (raw) {
      const d = JSON.parse(raw) as Partial<
        Pick<Room, 'scenes' | 'current' | 'tokens' | 'init' | 'handouts' | 'sheets' | 'macros'>
      >;
      r.scenes = d.scenes || [];
      r.current = d.current || '';
      r.tokens = d.tokens || [];
      r.init = d.init || r.init;
      r.handouts = Array.isArray(d.handouts) ? d.handouts : [];
      for (const sc of r.scenes) for (const t of sc.tokens || []) migrateTokenConds(t); // condições antigas gravadas como emoji
      r.macros = d.macros && typeof d.macros === 'object' && !Array.isArray(d.macros) ? d.macros : {};
      r.sheets = d.sheets && typeof d.sheets === 'object' && !Array.isArray(d.sheets) ? d.sheets : {};
    }
  } catch (e) {
    console.error('load', (e as Error).message);
  }
  if (!r.scenes.length) {
    const s: Scene = { id: uid(), name: 'Cenário 1', fog: [], tokens: [] };
    r.scenes = [s];
    r.current = s.id;
  }
  r.scenes.forEach((s) => {
    if (!Array.isArray(s.tokens)) s.tokens = [];
  });
  if (!r.scenes.some((s) => s.id === r.current)) r.current = r.scenes[0].id;
  if (r.tokens.length && !sceneOf(r).tokens.length) sceneOf(r).tokens = r.tokens; // migra formato antigo
  r.tokens = [];
  await loadImage(r, r.current);
}

export async function loadImage(r: Room, id: string): Promise<string | null> {
  if (r.images.has(id)) return r.images.get(id) ?? null;
  let v: string | null = null;
  try {
    v = await store.get(IMG(r.name, id));
  } catch (e) {
    console.error('img', (e as Error).message);
  }
  r.images.set(id, v || null);
  return v || null;
}

export function save(r: Room): void {
  if (r.saveT) clearTimeout(r.saveT);
  r.saveT = setTimeout(() => void flush(r), 800);
}

export async function flush(r: Room): Promise<void> {
  if (r.saveT) clearTimeout(r.saveT);
  if (r.closed) return;
  try {
    const scenes = r.scenes.map((sc) => (sc.areas ? { ...sc, areas: sc.areas.filter((a) => !a.exp) } : sc)); // áreas temporárias não são gravadas
    const live = new Set(r.scenes.flatMap((sc) => sc.tokens.map((t) => t.gid || t.id)));
    for (const k of Object.keys(r.sheets)) if (!live.has(k)) delete r.sheets[k]; // ficha de peão excluído
    await store.set(
      KEY(r.name),
      JSON.stringify({
        scenes,
        current: r.current,
        tokens: r.tokens,
        init: r.init,
        handouts: r.handouts,
        sheets: r.sheets,
        macros: r.macros,
      }),
    );
  } catch (e) {
    console.error('save', (e as Error).message);
  }
}

/** desconecta do tabuleiro um participante removido ou que saiu da campanha */
export function kickUser(campaignId: string, userId: string): void {
  const room = rooms.get(campaignId);
  if (!room) return;
  for (const c of room.clients) if (c.userId === userId) c.close(1008, 'Você não participa mais desta partida.');
}

/** campanha excluída: desconecta todos e apaga o estado do tabuleiro (JSON da sala + imagens dos cenários) */
export async function purgeCampaignState(campaignId: string): Promise<void> {
  const room = rooms.get(campaignId);
  let sceneIds: string[] = room ? room.scenes.map((s) => s.id) : [];
  if (room) {
    room.closed = true;
    if (room.saveT) clearTimeout(room.saveT);
    rooms.delete(campaignId);
    for (const c of room.clients) c.close(1008, 'Esta partida foi encerrada pelo Mestre.');
  } else {
    try {
      const raw = await store.get(KEY(campaignId));
      if (raw) sceneIds = ((JSON.parse(raw) as { scenes?: Scene[] }).scenes || []).map((s) => s.id);
    } catch (e) {
      console.error('purge/ler', (e as Error).message);
    }
  }
  try {
    await Promise.all([store.del(KEY(campaignId)), ...sceneIds.map((id) => store.del(IMG(campaignId, id)))]);
  } catch (e) {
    console.error('purge/apagar', (e as Error).message);
  }
}

/** troca o tema da sala e avisa todos os conectados */
export function setRoomSettings(campaignId: string, settings: CampaignSettings): void {
  const r = rooms.get(campaignId);
  if (!r) return;
  r.settings = settings;
  const msg = JSON.stringify({ type: 'settings', settings });
  for (const c of r.clients) if (c.readyState === 1) c.send(msg);
}

/** avisa a mesa aberta de que a história, os personagens ou a galeria mudaram */
export function notifyArchive(campaignId: string): void {
  const msg = JSON.stringify({ type: 'archiveChanged' });
  for (const c of rooms.get(campaignId)?.clients ?? []) if (c.readyState === 1) c.send(msg);
}

export function setRoomTheme(campaignId: string, theme: string): void {
  const r = rooms.get(campaignId);
  if (!r) return;
  r.theme = theme;
  const msg = JSON.stringify({ type: 'theme', theme });
  for (const c of r.clients) if (c.readyState === 1) c.send(msg);
}

export interface CampaignSnapshot {
  scenes: Scene[];
  current: string;
  handouts: Handout[];
  sheets: Record<string, Sheet>;
  images: Record<string, string>;
}

/** lê o estado de uma campanha para exportar: da sala viva (mais atual) ou direto do armazenamento, sem criar sala */
export async function readCampaignState(campaignId: string): Promise<CampaignSnapshot> {
  const live = rooms.get(campaignId);
  let src: Pick<Room, 'scenes' | 'current' | 'handouts' | 'sheets'>;
  if (live) {
    await live.ready;
    src = live;
  } else {
    const raw = await store.get(KEY(campaignId));
    const d = (raw ? JSON.parse(raw) : {}) as Partial<Pick<Room, 'scenes' | 'current' | 'handouts' | 'sheets'>>;
    src = { scenes: d.scenes || [], current: d.current || '', handouts: d.handouts || [], sheets: d.sheets || {} };
  }
  const images: Record<string, string> = {};
  for (const sc of src.scenes) {
    const img = live ? await loadImage(live, sc.id) : await store.get(IMG(campaignId, sc.id));
    if (img) images[sc.id] = img;
  }
  return { scenes: src.scenes, current: src.current, handouts: src.handouts, sheets: src.sheets, images };
}

/** grava o estado inicial de uma campanha recém-criada (importação) */
export async function writeCampaignState(
  campaignId: string,
  c: Omit<CampaignSnapshot, 'images'>,
  images: Record<string, string>,
): Promise<void> {
  const init: Initiative = { list: [], turnId: null, round: 1 };
  await store.set(
    KEY(campaignId),
    JSON.stringify({ scenes: c.scenes, current: c.current, tokens: [], init, handouts: c.handouts, sheets: c.sheets }),
  );
  await Promise.all(Object.entries(images).map(([id, img]) => store.set(IMG(campaignId, id), img)));
}
