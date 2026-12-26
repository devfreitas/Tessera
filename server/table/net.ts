import crypto from 'node:crypto';
import { dimsOf } from '../../src/shared/constants';
import type { Initiative, SceneInfo, ServerMsg, StateMsg, Token } from '../../src/shared/types';
import { type Client, type Room, sceneOf, sceneTokens } from './room';

export const send = (ws: Client, m: ServerMsg): void => {
  if (ws.readyState === 1) ws.send(JSON.stringify(m));
};
const MSG_WINDOW_MS = 1000,
  MSG_LIMIT = 60,
  MAX_STRIKES = 5;
/**
 * Controle de fluxo por conexão: até 60 mensagens por segundo. O excedente é descartado e quem
 * estoura o limite em 5 janelas seguidas é desconectado (cliente com defeito ou abusivo).
 */
export function allowMessage(ws: Client, now = Date.now()): boolean {
  if (!ws.msgWindowStart || now - ws.msgWindowStart >= MSG_WINDOW_MS) {
    ws.strikes = (ws.msgCount ?? 0) > MSG_LIMIT ? (ws.strikes ?? 0) + 1 : 0;
    ws.msgWindowStart = now;
    ws.msgCount = 0;
    if ((ws.strikes ?? 0) >= MAX_STRIKES) {
      ws.close(1008, 'Mensagens demais.');
      return false;
    }
  }
  ws.msgCount = (ws.msgCount ?? 0) + 1;
  return ws.msgCount <= MSG_LIMIT;
}

export const broadcast = (r: Room, m: ServerMsg): void => r.clients.forEach((c) => send(c, m));

/** o papel vem da participação na partida (banco de dados), nunca de senha digitada */
export const isMaster = (ws: Client): boolean => ws.role === 'GM';
export const hashPid = (p: string) =>
  crypto
    .createHash('sha256')
    .update('pid:' + String(p || ''))
    .digest('hex')
    .slice(0, 24);
export const canControl = (ws: Client, t: Token): boolean => isMaster(ws) || !t.owner || t.owner === ws.pidHash;

// ---------- visibilidade (peão escondido ou sob neblina não é enviado aos jogadores) ----------
const inFog = (r: Room, t: Token): boolean => {
  const fog = sceneOf(r).fog;
  if (!fog || !fog.length) return false;
  const f = new Set(fog),
    z = t.size || 1,
    { cols } = dimsOf(sceneOf(r));
  for (let dx = 0; dx < z; dx++)
    for (let dy = 0; dy < z; dy++) if (!f.has((t.row + dy) * cols + t.col + dx)) return false;
  return true;
};
export const canSee = (r: Room, ws: Client, t: Token): boolean =>
  t.staged ? t.by === ws.pidHash : isMaster(ws) || t.owner === ws.pidHash || (!t.hidden && !inFog(r, t));

const visIds = (r: Room, ws: Client) =>
  sceneTokens(r)
    .filter((t) => canSee(r, ws, t))
    .map((t) => t.id)
    .join(',');

/** peões que este cliente pode ver; `rec` guarda o que foi enviado, para detectar mudanças depois */
function tokensFor(r: Room, ws: Client, rec = true): Token[] {
  if (rec) ws.visKey = visIds(r, ws);
  return sceneTokens(r).filter((t) => canSee(r, ws, t));
}

function initFor(r: Room, ws: Client): Initiative {
  if (isMaster(ws)) return r.init;
  const vis = new Set(tokensFor(r, ws, false).map((t) => t.id));
  return {
    ...r.init,
    list: r.init.list.filter((e) => vis.has(e.id)),
    turnId: r.init.turnId && vis.has(r.init.turnId) ? r.init.turnId : null,
  };
}

function sceneList(r: Room, ws: Client): SceneInfo[] {
  const master = isMaster(ws);
  return r.scenes.map((s) => ({
    id: s.id,
    name: s.name,
    notes: master ? s.notes || '' : undefined,
    portals: master ? s.portals || [] : undefined,
    tokens: master
      ? s.tokens.filter((t) => !t.staged).map((t) => ({ id: t.id, gid: t.gid || t.id, name: t.name, color: t.color }))
      : undefined,
  }));
}

const sendTokensTo = (ws: Client, r: Room) =>
  send(ws, { type: 'tokens', tokens: tokensFor(r, ws), init: initFor(r, ws) });
export const sendScenes = (r: Room) =>
  r.clients.forEach((c) => send(c, { type: 'scenes', scenes: sceneList(r, c), current: r.current }));
export const sendTokens = (r: Room) => {
  r.clients.forEach((c) => sendTokensTo(c, r));
  sendScenes(r);
};
export const sendInit = (r: Room) => r.clients.forEach((c) => send(c, { type: 'init', init: initFor(r, c) }));

/** depois de mover um peão ou mexer na neblina: quem passou a ver/deixou de ver recebe a lista nova */
export function syncVisibility(r: Room, moved?: Token): void {
  const movedMsg = (t: Token): ServerMsg => ({ type: 'moved', id: t.id, col: t.col, row: t.row });
  r.clients.forEach((c) => {
    if (isMaster(c)) {
      if (moved) send(c, movedMsg(moved));
      return;
    }
    if (visIds(r, c) !== c.visKey) {
      sendTokensTo(c, r);
      return;
    }
    if (moved && canSee(r, c, moved)) send(c, movedMsg(moved));
  });
}

export const sendScene = (r: Room) =>
  r.clients.forEach((c) =>
    send(c, {
      type: 'scene',
      scenes: sceneList(r, c),
      current: r.current,
      image: r.images.get(r.current) || null,
      fog: sceneOf(r).fog,
      areas: sceneOf(r).areas || [],
      ...dimsOf(sceneOf(r)),
      tokens: tokensFor(r, c),
      init: initFor(r, c),
    }),
  );

export const stateMsg = (r: Room, ws: Client): StateMsg => ({
  type: 'state',
  master: isMaster(ws),
  sessionActive: !!r.sessionActive,
  scenes: sceneList(r, ws),
  current: r.current,
  image: r.images.get(r.current) || null,
  fog: sceneOf(r).fog,
  areas: sceneOf(r).areas || [],
  ...dimsOf(sceneOf(r)),
  tokens: tokensFor(r, ws),
  init: initFor(r, ws),
  me: ws.pidHash,
  rolls: r.rolls.filter((x) => !x.secret || isMaster(ws)),
});
