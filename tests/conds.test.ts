import { describe, expect, it, vi } from 'vitest';
vi.mock('../server/core/db', () => ({ prisma: {} }));
import { handle, tickConds } from '../server/table/handlers';
import type { Client, Room } from '../server/table/room';
import type { ServerMsg, Token } from '../src/shared/types';

function mkClient(role: 'GM' | 'PLAYER', pid: string, log: ServerMsg[]): Client {
  return {
    readyState: 1,
    send: (s: string) => log.push(JSON.parse(s)),
    role,
    pidHash: pid,
    displayName: pid,
  } as unknown as Client;
}
const tok = (): Token =>
  ({
    id: 't1',
    gid: 'g',
    name: 'Aria',
    color: '#f00',
    col: 1,
    row: 1,
    size: 1,
    owner: 'pl',
    ownerName: 'P',
  }) as unknown as Token;
function mkRoom(...clients: Client[]): Room {
  const r = {
    name: 'T',
    clients: new Set(clients),
    scenes: [{ id: 's1', name: 'Cena', tokens: [tok()], fog: [], areas: [] }],
    current: 's1',
    init: {
      list: [
        { id: 't1', v: 10 },
        { id: 't2', v: 5 },
      ],
      turnId: 't1',
      round: 1,
      started: true,
    },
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
    set: (v: Token[]) => {
      r.scenes[0].tokens = v;
    },
  });
  return r;
}

describe('condições com duração (servidor)', () => {
  it('mestre define a duração; jogador não consegue impor uma', async () => {
    const log: ServerMsg[] = [],
      gm = mkClient('GM', 'gm', log),
      pl = mkClient('PLAYER', 'pl', log),
      r = mkRoom(gm, pl);
    const t = r.scenes[0].tokens[0];
    await handle(r, gm, { type: 'editToken', id: 't1', conds: ['fire'], condT: { fire: 3 } });
    expect(t.condT).toEqual({ fire: 3 });
    await handle(r, pl, { type: 'editToken', id: 't1', conds: ['fire', 'frost'], condT: { frost: 50 } });
    expect(t.conds).toEqual(['fire', 'frost']);
    expect(t.condT).toEqual({ fire: 3 }); // a do jogador foi ignorada; a existente continua
    await handle(r, gm, { type: 'editToken', id: 't1', conds: ['fire'] });
    expect(t.condT).toEqual({ fire: 3 });
    await handle(r, gm, { type: 'editToken', id: 't1', conds: [] });
    expect(t.condT).toBeUndefined(); // sem condição, sem contador
  });

  it('a duração é limitada a 1–99 rodadas', async () => {
    const gm = mkClient('GM', 'gm', []),
      r = mkRoom(gm);
    await handle(r, gm, {
      type: 'editToken',
      id: 't1',
      conds: ['fire', 'poison', 'sleep'],
      condT: { fire: 500, poison: 0, sleep: 2.4 },
    });
    expect(r.scenes[0].tokens[0].condT).toEqual({ fire: 99, sleep: 2 });
  });

  it('avançar a rodada abate 1 e remove ao chegar a zero; indefinidas ficam', async () => {
    const gm = mkClient('GM', 'gm', []),
      r = mkRoom(gm);
    await handle(r, gm, { type: 'editToken', id: 't1', conds: ['fire', 'poison'], condT: { fire: 2 } });
    const t = r.scenes[0].tokens[0];
    await handle(r, gm, { type: 'initNext' }); // t1 → t2 (mesma rodada)
    expect(t.condT).toEqual({ fire: 2 });
    await handle(r, gm, { type: 'initNext' }); // t2 → t1: nova rodada
    expect(r.init.round).toBe(2);
    expect(t.condT).toEqual({ fire: 1 });
    expect(t.conds).toEqual(['fire', 'poison']);
    expect(tickConds(r)).toBe(true);
    expect(t.conds).toEqual(['poison']);
    expect(t.condT).toBeUndefined();
    expect(tickConds(r)).toBe(false);
  });
});

import { migrateCond, migrateTokenConds } from '../src/shared/constants';
describe('condições antigas gravadas como emoji', () => {
  it('são convertidas para os identificadores atuais', () => {
    const t = { conds: ['\u{1F525}', 'frost', 'lixo'], condT: { '\u{1F525}': 3, '\u2744\uFE0F': 1 } };
    migrateTokenConds(t);
    expect(t.conds).toEqual(['fire', 'frost']);
    expect(t.condT).toEqual({ fire: 3, frost: 1 });
    expect(migrateCond('poison')).toBe('poison');
  });
});
