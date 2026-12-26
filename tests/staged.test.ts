import { describe, expect, it, vi } from 'vitest';
vi.mock('../server/core/db', () => ({ prisma: {} }));
import { handle } from '../server/table/handlers';
import { canSee } from '../server/table/net';
import type { Client, Room } from '../server/table/room';
import type { ServerMsg } from '../src/shared/types';

function mkClient(role: 'GM' | 'PLAYER', pid: string, log: ServerMsg[]): Client {
  return {
    readyState: 1,
    send: (s: string) => log.push(JSON.parse(s)),
    role,
    pidHash: pid,
    displayName: pid,
  } as unknown as Client;
}
function mkRoom(...clients: Client[]): Room {
  const r = {
    name: 'T',
    clients: new Set(clients),
    scenes: [{ id: 's1', name: 'Cena', tokens: [], fog: [], areas: [] }],
    current: 's1',
    init: { list: [], turnId: null, round: 1, started: false },
    images: new Map(),
    saveT: null,
    undo: [],
    rolls: [],
    chat: [],
    handouts: [],
    sheets: {},
    macros: {},
    sessionActive: true,
    closed: true,
  } as unknown as Room;
  Object.defineProperty(r, 'tokens', {
    get: () => r.scenes[0].tokens,
    set: (v: never[]) => {
      r.scenes[0].tokens = v;
    },
  });
  return r;
}

describe('personagem guardado na bandeja', () => {
  it('nasce guardado, só o criador o vê, e não pode ser movido', async () => {
    const lp: ServerMsg[] = [],
      lo: ServerMsg[] = [],
      lg: ServerMsg[] = [];
    const pl = mkClient('PLAYER', 'pl', lp),
      other = mkClient('PLAYER', 'ot', lo),
      gm = mkClient('GM', 'gm', lg),
      r = mkRoom(pl, other, gm);
    await handle(r, pl, { type: 'addToken', name: 'Aria', color: '#ff0000', col: 2, row: 2 } as never);
    const t = r.scenes[0].tokens[0];
    expect(t.staged).toBe(true);
    expect(canSee(r, pl, t)).toBe(true);
    expect(canSee(r, other, t)).toBe(false);
    expect(canSee(r, gm, t)).toBe(false);
    await handle(r, pl, { type: 'moveToken', id: t.id, col: 5, row: 5 } as never);
    expect(t.col).toBe(2);
  });

  it('só o criador o envia ao mapa; em área limpa todos veem, sob neblina só o dono/mestre', async () => {
    const pl = mkClient('PLAYER', 'pl', []),
      other = mkClient('PLAYER', 'ot', []),
      r = mkRoom(pl, other);
    await handle(r, pl, { type: 'addToken', name: 'Aria', color: '#ff0000', col: 0, row: 0 } as never);
    const t = r.scenes[0].tokens[0];
    await handle(r, other, { type: 'placeToken', id: t.id, col: 4, row: 4 } as never);
    expect(t.staged).toBe(true);
    await handle(r, pl, { type: 'placeToken', id: t.id, col: 4, row: 4 } as never);
    expect(t.staged).toBeUndefined();
    expect(canSee(r, other, t)).toBe(true);
    r.scenes[0].fog = [4 * 21 + 4];
    expect(canSee(r, other, t)).toBe(false);
    expect(canSee(r, pl, t)).toBe(true);
  });
});
