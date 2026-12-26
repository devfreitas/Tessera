// Chat da mesa, lista de jogadores online e handouts (documentos revelados a quem o Mestre escolher).
import type { ChatMsg, ClientMsg, Handout, PlayerInfo } from '../../src/shared/types';
import { MAX_SCENE_IMG } from '../core/config';
import { isMaster, send } from './net';
import { type Client, type Room, save, uid } from './room';
import { okImg } from '../core/validate';

const CHAT_MAX = 500,
  CHAT_KEEP = 100,
  CHAT_GAP_MS = 250;
export const HANDOUT_TEXT_MAX = 8000,
  HANDOUT_TITLE_MAX = 60,
  HANDOUT_MAX = 40;

// ---------- jogadores online ----------
export function playersOf(r: Room): PlayerInfo[] {
  const seen = new Map<string, PlayerInfo>();
  for (const c of r.clients)
    if (!seen.has(c.pidHash)) seen.set(c.pidHash, { id: c.pidHash, name: c.displayName, role: c.role });
  return [...seen.values()];
}
export const sendPlayers = (r: Room): void => {
  const players = playersOf(r);
  r.clients.forEach((c) => send(c, { type: 'players', players }));
};

// ---------- chat ----------
/** quem pode ler: mensagens públicas, o remetente, o destinatário e, nos sussurros ao Mestre, o próprio Mestre */
const canRead = (c: Client, m: ChatMsg): boolean =>
  !m.to || c.pidHash === m.fromId || c.pidHash === m.to || (m.to === 'gm' && isMaster(c));

export function handleChat(r: Room, ws: Client, m: Extract<ClientMsg, { type: 'chat' }>): void {
  const text = String(m.text ?? '')
    .trim()
    .slice(0, CHAT_MAX);
  if (!text) return;
  const now = Date.now();
  if (ws.lastChat && now - ws.lastChat < CHAT_GAP_MS) return;
  ws.lastChat = now;

  const msg: ChatMsg = { id: uid(), ts: now, from: ws.displayName, fromId: ws.pidHash, role: ws.role, text };
  if (m.to) {
    if (isMaster(ws)) {
      const target = playersOf(r).find((p) => p.id === m.to && p.role === 'PLAYER');
      if (!target) return send(ws, { type: 'error', msg: 'Esse jogador não está conectado.' });
      msg.to = target.id;
      msg.toName = target.name;
    } else {
      msg.to = 'gm';
      msg.toName = 'Mestre'; // jogadores só sussurram para o Mestre
    }
  }
  r.chat.push(msg);
  if (r.chat.length > CHAT_KEEP) r.chat.shift();
  r.clients.forEach((c) => {
    if (canRead(c, msg)) send(c, { type: 'chat', msg });
  });
}

export const sendChatHistory = (r: Room, ws: Client): void =>
  send(ws, { type: 'chatHistory', msgs: r.chat.filter((m) => canRead(ws, m)) });

// ---------- handouts ----------
export const handoutsFor = (r: Room, ws: Client): Handout[] =>
  isMaster(ws)
    ? r.handouts
    : r.handouts
        .filter((h) => h.to === 'all' || (Array.isArray(h.to) && h.to.includes(ws.pidHash)))
        .map((h) => ({ ...h, to: 'all' as const }));

export const sendHandoutsTo = (r: Room, ws: Client): void =>
  send(ws, { type: 'handouts', handouts: handoutsFor(r, ws) });
const sendHandouts = (r: Room): void => r.clients.forEach((c) => sendHandoutsTo(r, c));

export function handleHandout(
  r: Room,
  ws: Client,
  m: Extract<ClientMsg, { type: 'handoutSave' | 'handoutDelete' }>,
): void {
  if (!isMaster(ws)) return;
  if (m.type === 'handoutDelete') {
    r.handouts = r.handouts.filter((h) => h.id !== m.id);
    sendHandouts(r);
    save(r);
    return;
  }
  const title = String(m.title ?? '')
    .trim()
    .slice(0, HANDOUT_TITLE_MAX);
  if (!title) return send(ws, { type: 'error', msg: 'Dê um título ao documento.' });
  const kind = m.kind === 'image' ? 'image' : 'text';
  if (kind === 'image' && !okImg(m.body, MAX_SCENE_IMG))
    return send(ws, { type: 'error', msg: 'Imagem inválida ou grande demais.' });
  const body = kind === 'image' ? m.body : String(m.body ?? '').slice(0, HANDOUT_TEXT_MAX);
  const to =
    m.to === 'all'
      ? 'all'
      : Array.isArray(m.to)
        ? [...new Set(m.to.filter((x) => typeof x === 'string'))].slice(0, 50)
        : [];
  const existing = m.id ? r.handouts.find((h) => h.id === m.id) : undefined;
  if (existing) Object.assign(existing, { title, kind, body, to, ts: Date.now() });
  else {
    if (r.handouts.length >= HANDOUT_MAX)
      return send(ws, { type: 'error', msg: `Limite de ${HANDOUT_MAX} documentos atingido.` });
    r.handouts.push({ id: uid(), title, kind, body, to, ts: Date.now() });
  }
  sendHandouts(r);
  save(r);
}
