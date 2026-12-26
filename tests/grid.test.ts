import { describe, expect, it, vi } from 'vitest';
vi.mock('../server/core/db', () => ({ prisma: {} }));
const mem = vi.hoisted(() => new Map<string, string>());
vi.mock('../server/core/store', () => ({
  KEY: (id: string) => `sala:${id}`,
  IMG: (id: string, s: string) => `img:${id}:${s}`,
  store: {
    kind: 'arquivo',
    get: async (k: string) => mem.get(k) ?? null,
    set: async (k: string, v: string) => {
      mem.set(k, v);
    },
    del: async (k: string) => {
      mem.delete(k);
    },
  },
}));
import { handle } from '../server/table/handlers';
import { applyMapSize, resizeScene } from '../server/table/resize';
import { KEY } from '../server/core/store';
import { rooms, type Client, type Room } from '../server/table/room';
import type { ServerMsg } from '../src/shared/types';
import { dimsOf } from '../src/shared/constants';
import { normalizeSettings } from '../src/shared/settings';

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
    settings: {},
  } as unknown as Room;
  Object.defineProperty(r, 'tokens', {
    get: () => r.scenes[0].tokens,
    set: (v: never[]) => {
      r.scenes[0].tokens = v;
    },
  });
  return r;
}

describe('mapa de tamanho variável', () => {
  it('mantém as mesmas casas cobertas pela névoa ao ampliar', () => {
    const r = room();
    r.scenes[0].fog = [0, 1, 21, 22]; // (0,0) (1,0) (0,1) (1,1) em 21 colunas
    expect(resizeScene(r.scenes, r.scenes[0], 30, 30)).toBe(true);
    expect(dimsOf(r.scenes[0])).toEqual({ cols: 30, rows: 30 });
    expect([...r.scenes[0].fog].sort((a, b) => a - b)).toEqual([0, 1, 30, 31]);
    expect(resizeScene(r.scenes, r.scenes[0], 30, 30)).toBe(false);
  });
  it('limita o tamanho e descarta o que fica fora ao reduzir', () => {
    const r = room();
    resizeScene(r.scenes, r.scenes[0], 999, 2);
    expect(dimsOf(r.scenes[0])).toEqual({ cols: 60, rows: 8 });
    r.scenes[0].fog = [59, 60 * 7 + 59];
    resizeScene(r.scenes, r.scenes[0], 10, 8);
    expect(r.scenes[0].fog).toEqual([]);
  });
  it('a mesa não aceita mais mudança de tamanho, nem do Mestre', async () => {
    const gm = mk('GM', 'gm', []),
      r = room(gm);
    await handle(r, gm, { type: 'setGrid', cols: 30, rows: 30 } as never);
    expect(dimsOf(r.scenes[0])).toEqual({ cols: 21, rows: 12 });
  });
  it('aplica o tamanho a todos os cenários da mesa aberta e avisa quem está nela', async () => {
    const log: ServerMsg[] = [],
      gm = mk('GM', 'gm', log),
      r = room(gm);
    r.ready = Promise.resolve();
    r.scenes.push({ id: 's2', name: 'Outra', tokens: [{ id: 't', col: 20, row: 11, size: 1 }], fog: [] } as never);
    rooms.set('T', r);
    await applyMapSize('T', 12, 8);
    rooms.delete('T');
    expect(r.scenes.map(dimsOf)).toEqual([
      { cols: 12, rows: 8 },
      { cols: 12, rows: 8 },
    ]);
    expect(r.scenes[1].tokens[0]).toMatchObject({ col: 11, row: 7 });
    expect(log.length).toBeGreaterThan(0);
  });
  it('com a mesa fechada, altera o estado gravado sem perder o resto', async () => {
    mem.set(
      KEY('F'),
      JSON.stringify({ scenes: [{ id: 'a', name: 'A', tokens: [], fog: [] }], current: 'a', handouts: [{ id: 'h' }] }),
    );
    await applyMapSize('F', 32, 24);
    const saved = JSON.parse(mem.get(KEY('F'))!);
    expect(dimsOf(saved.scenes[0])).toEqual({ cols: 32, rows: 24 });
    expect(saved.handouts).toEqual([{ id: 'h' }]);
    expect(rooms.has('F')).toBe(false);
  });
  it('tamanho padrão da campanha é normalizado', () => {
    expect(normalizeSettings({ tools: {}, map: { cols: 500, rows: 1 } }).map).toEqual({ cols: 60, rows: 8 });
  });
});
