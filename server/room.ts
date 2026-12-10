import crypto from 'node:crypto';
import type WebSocket from 'ws';
import type { Initiative, RollEntry, Scene, Token } from '../src/shared/types';
import { IMG, KEY, store } from './store';

export type Role = 'GM' | 'PLAYER';
/** estado de cada conexão: quem é (sessão HTTP), papel na partida e o que já foi enviado */
export interface ClientState {
  userId: string; displayName: string; role: Role; pidHash: string; visKey?: string; lastPing?: number;
  /** controle de fluxo de mensagens recebidas (ver allowMessage em net.ts) */
  msgWindowStart?: number; msgCount?: number; strikes?: number;
}
export type Client = WebSocket & ClientState;

export type UndoAction =
  | { t: 'move'; id: string; col: number; row: number }
  | { t: 'fog'; sid: string; fog: number[] }
  | { t: 'hp'; id: string; hp?: number; maxHp?: number }
  | { t: 'pe'; id: string; pe?: number; maxPe?: number };
export type UndoEntry = UndoAction & { actor: string };

export interface Room {
  name: string;
  clients: Set<Client>;
  scenes: Scene[];
  current: string;
  tokens: Token[];                       // legado (antes dos peões ficarem por cenário)
  init: Initiative;
  images: Map<string, string | null>;
  saveT: NodeJS.Timeout | null;
  undo: UndoEntry[];
  rolls: RollEntry[];
  sessionActive?: boolean;
  /** sala encerrada (campanha excluída): nada mais deve ser gravado */
  closed?: boolean;
  ready: Promise<void>;
}

export const uid = () => crypto.randomUUID();
export const rooms = new Map<string, Room>();

export const sceneOf = (r: Room): Scene => r.scenes.find(s => s.id === r.current)!;
export const sceneTokens = (r: Room): Token[] => sceneOf(r).tokens;

export function getRoom(name: string): Room {
  const existing = rooms.get(name);
  if (existing) return existing;
  const r: Room = {
    name, clients: new Set(), scenes: [], current: '', tokens: [],
    init: { list: [], turnId: null, round: 1 }, images: new Map(), saveT: null, undo: [], rolls: [],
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
      const d = JSON.parse(raw) as Partial<Pick<Room, 'scenes' | 'current' | 'tokens' | 'init'>>;
      r.scenes = d.scenes || []; r.current = d.current || ''; r.tokens = d.tokens || [];
      r.init = d.init || r.init;
    }
  } catch (e) { console.error('load', (e as Error).message); }
  if (!r.scenes.length) { const s: Scene = { id: uid(), name: 'Cenário 1', fog: [], tokens: [] }; r.scenes = [s]; r.current = s.id; }
  r.scenes.forEach(s => { if (!Array.isArray(s.tokens)) s.tokens = []; });
  if (!r.scenes.some(s => s.id === r.current)) r.current = r.scenes[0].id;
  if (r.tokens.length && !sceneOf(r).tokens.length) sceneOf(r).tokens = r.tokens;   // migra formato antigo
  r.tokens = [];
  await loadImage(r, r.current);
}

export async function loadImage(r: Room, id: string): Promise<string | null> {
  if (r.images.has(id)) return r.images.get(id) ?? null;
  let v: string | null = null;
  try { v = await store.get(IMG(r.name, id)); } catch (e) { console.error('img', (e as Error).message); }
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
    const scenes = r.scenes.map(sc => (sc.areas ? { ...sc, areas: sc.areas.filter(a => !a.exp) } : sc));   // áreas temporárias não são gravadas
    await store.set(KEY(r.name), JSON.stringify({ scenes, current: r.current, tokens: r.tokens, init: r.init }));
  } catch (e) { console.error('save', (e as Error).message); }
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
  let sceneIds: string[] = room ? room.scenes.map(s => s.id) : [];
  if (room) {
    room.closed = true;
    if (room.saveT) clearTimeout(room.saveT);
    rooms.delete(campaignId);
    for (const c of room.clients) c.close(1008, 'Esta partida foi encerrada pelo Mestre.');
  } else {
    try {
      const raw = await store.get(KEY(campaignId));
      if (raw) sceneIds = ((JSON.parse(raw) as { scenes?: Scene[] }).scenes || []).map(s => s.id);
    } catch (e) { console.error('purge/ler', (e as Error).message); }
  }
  try {
    await Promise.all([store.del(KEY(campaignId)), ...sceneIds.map(id => store.del(IMG(campaignId, id)))]);
  } catch (e) { console.error('purge/apagar', (e as Error).message); }
}
