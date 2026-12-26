import type { RollEntry } from '../../src/shared/types';
import { isMaster, send } from './net';
import type { Room } from './room';

/** limite do atraso agendado, em segundos */
const REVEAL_MAX_DELAY = 300;

const timers = new WeakMap<Room, Map<string, ReturnType<typeof setTimeout>>>();
const timersOf = (r: Room) => {
  let m = timers.get(r);
  if (!m) timers.set(r, (m = new Map()));
  return m;
};

const secretRoll = (r: Room, id: string): RollEntry | undefined =>
  r.rolls.find((x) => x.id === id && x.secret && !x.revealed);
const stopTimer = (r: Room, id: string) => {
  const t = timersOf(r).get(id);
  if (t) clearTimeout(t);
  timersOf(r).delete(id);
};
const toMasters = (r: Room, roll: RollEntry) =>
  r.clients.forEach((c) => {
    if (isMaster(c)) send(c, { type: 'rollUpdate', roll });
  });

/** torna a rolagem pública: a partir daqui o servidor passa a enviá-la a todos (inclusive ao reconectar) */
export function revealRoll(r: Room, id: string): boolean {
  const roll = secretRoll(r, id);
  if (!roll || r.closed) return false;
  stopTimer(r, id);
  roll.secret = false;
  roll.revealed = true;
  delete roll.revealAt;
  r.clients.forEach((c) => send(c, { type: 'rollReveal', roll }));
  return true;
}

/** revela agora (`delaySec` = 0) ou agenda a revelação; o Mestre pode cancelar até lá */
export function scheduleReveal(r: Room, id: string, delaySec: number): boolean {
  const roll = secretRoll(r, id);
  if (!roll) return false;
  const delay = Math.max(0, Math.min(REVEAL_MAX_DELAY, Math.floor(Number(delaySec) || 0)));
  if (delay === 0) return revealRoll(r, id);
  stopTimer(r, id);
  roll.revealAt = Date.now() + delay * 1000;
  timersOf(r).set(
    id,
    setTimeout(() => revealRoll(r, id), delay * 1000),
  );
  toMasters(r, roll);
  return true;
}

export function cancelReveal(r: Room, id: string): boolean {
  const roll = secretRoll(r, id);
  if (!roll || !timersOf(r).has(id)) return false;
  stopTimer(r, id);
  delete roll.revealAt;
  toMasters(r, roll);
  return true;
}
