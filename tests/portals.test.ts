import { describe, expect, it, vi } from 'vitest';
vi.mock('../server/core/db', () => ({ prisma: {} }));
import { handle } from '../server/table/handlers';
import type { Client, Room } from '../server/table/room';
import type { ServerMsg } from '../src/shared/types';

function mk(role: 'GM' | 'PLAYER', pid: string, log: ServerMsg[]): Client {
  return {
    readyState: 1,
    send: (s: string) => log.push(JSON.parse(s)),
    role,
    pidHash: pid,
    displayName: pid,
  } as unknown as Client;
}
function room(...c: Client[]): Room {
  const r = {
    name: 'T',
    clients: new Set(c),
    current: 's1',
    scenes: [
      {
        id: 's1',
        name: 'Vila',
        tokens: [
          { id: 't1', gid: 'g1', name: 'Aria', color: '#f00', col: 2, row: 2, size: 1, owner: 'pl', ownerName: 'pl' },
          { id: 't2', gid: 'g2', name: 'Kael', color: '#00f', col: 3, row: 2, size: 1, owner: 'p2', ownerName: 'p2' },
        ],
        fog: [],
        areas: [],
      },
      { id: 's2', name: 'Casa', cols: 10, rows: 10, tokens: [], fog: [], areas: [] },
    ],
    init: { list: [], turnId: null, round: 1, started: false },
    images: new Map(),
    saveT: null,
    undo: [],
    rolls: [],
    chat: [],
    handouts: [],
    sheets: {},
    settings: {},
  } as unknown as Room;
  Object.defineProperty(r, 'tokens', { get: () => r.scenes.find((s) => s.id === r.current)!.tokens, set: () => {} });
  return r;
}

describe('portais entre cenários', () => {
  it('avisa o mestre, leva o peão e o grupo, e troca o cenário da mesa', async () => {
    const lg: ServerMsg[] = [],
      lp: ServerMsg[] = [];
    const gm = mk('GM', 'gm', lg),
      pl = mk('PLAYER', 'pl', lp),
      r = room(gm, pl);
    await handle(r, pl, { type: 'addPortal', name: 'Porta', col: 5, row: 2, to: 's2', tc: 1, tr: 1 } as never);
    expect(r.scenes[0].portals).toBeUndefined(); // jogador não cria portais
    await handle(r, gm, { type: 'addPortal', name: 'Porta', col: 5, row: 2, to: 's2', tc: 1, tr: 1 } as never);
    const p = r.scenes[0].portals![0];
    await handle(r, pl, { type: 'moveToken', id: 't1', col: 5, row: 2 } as never);
    expect(lg.some((m) => m.type === 'portalPrompt' && m.portalId === p.id && m.tokenId === 't1')).toBe(true);
    expect(lp.some((m) => m.type === 'portalPrompt')).toBe(false);
    await handle(r, pl, { type: 'usePortal', portalId: p.id, tokenId: 't1' } as never);
    expect(r.current).toBe('s1'); // só o mestre usa
    await handle(r, gm, { type: 'usePortal', portalId: p.id, tokenId: 't1', group: true } as never);
    expect(r.current).toBe('s2');
    expect(r.scenes[0].tokens).toHaveLength(0);
    expect(r.scenes[1].tokens.map((t) => t.name).sort()).toEqual(['Aria', 'Kael']);
    const spots = new Set(r.scenes[1].tokens.map((t) => `${t.col},${t.row}`));
    expect(spots.size).toBe(2);
  });
});
