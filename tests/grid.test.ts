import { describe, expect, it, vi } from 'vitest';
vi.mock('../server/db', () => ({ prisma: {} }));
import { handle } from '../server/handlers';
import type { Client, Room } from '../server/room';
import type { ServerMsg } from '../src/shared/types';
import { dimsOf } from '../src/shared/constants';
import { normalizeSettings } from '../src/shared/settings';

function mk(role: 'GM' | 'PLAYER', pid: string, log: ServerMsg[]): Client {
  return { readyState: 1, send: (s: string) => log.push(JSON.parse(s)), role, pidHash: pid, displayName: pid } as unknown as Client;
}
function room(...c: Client[]): Room {
  const r = { name: 'T', clients: new Set(c), scenes: [{ id: 's1', name: 'Cena', tokens: [], fog: [], areas: [] }], current: 's1',
    init: { list: [], turnId: null, round: 1, started: false }, images: new Map(), saveT: null, undo: [], rolls: [], chat: [], handouts: [], sheets: {}, settings: {} } as unknown as Room;
  Object.defineProperty(r, 'tokens', { get: () => r.scenes[0].tokens, set: (v: never[]) => { r.scenes[0].tokens = v; } });
  return r;
}

describe('mapa de tamanho variável', () => {
  it('só o mestre muda o tamanho; a névoa mantém as mesmas casas', async () => {
    const lg: ServerMsg[] = [], lp: ServerMsg[] = [];
    const gm = mk('GM', 'gm', lg), pl = mk('PLAYER', 'pl', lp), r = room(gm, pl);
    r.scenes[0].fog = [0, 1, 21, 22]; // (0,0) (1,0) (0,1) (1,1) em 21 colunas
    await handle(r, pl, { type: 'setGrid', cols: 30, rows: 30 } as never);
    expect(dimsOf(r.scenes[0])).toEqual({ cols: 21, rows: 12 });
    await handle(r, gm, { type: 'setGrid', cols: 30, rows: 30 } as never);
    expect(dimsOf(r.scenes[0])).toEqual({ cols: 30, rows: 30 });
    expect([...r.scenes[0].fog].sort((a, b) => a - b)).toEqual([0, 1, 30, 31]);
  });
  it('limita o tamanho e descarta o que fica fora ao reduzir', async () => {
    const gm = mk('GM', 'gm', []), r = room(gm);
    await handle(r, gm, { type: 'setGrid', cols: 999, rows: 2 } as never);
    expect(dimsOf(r.scenes[0])).toEqual({ cols: 60, rows: 8 });
    r.scenes[0].fog = [59, 60 * 7 + 59];
    await handle(r, gm, { type: 'setGrid', cols: 10, rows: 8 } as never);
    expect(r.scenes[0].fog).toEqual([]);
  });
  it('tamanho padrão da campanha é normalizado', () => {
    expect(normalizeSettings({ tools: {}, map: { cols: 500, rows: 1 } }).map).toEqual({ cols: 60, rows: 8 });
  });
});
