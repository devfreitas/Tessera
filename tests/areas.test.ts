import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../server/core/db', () => ({ prisma: {} }));
import { handle } from '../server/table/handlers';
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
  return {
    name: 'T',
    clients: new Set(clients),
    scenes: [{ id: 's1', name: 'Cena', tokens: [], fog: [], areas: [] }],
    current: 's1',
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
    sessionActive: true,
    closed: true,
  } as unknown as Room;
}
const circle = { type: 'addArea', shape: 'circle', x: 5, y: 5, len: 3, color: '#ff0000', who: 'X' } as const;

describe('áreas de efeito (servidor)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('área fixa não tem validade; a temporária recebe ttl em segundos e some sozinha', async () => {
    const log: ServerMsg[] = [],
      gm = mkClient('GM', 'gm', log),
      r = mkRoom(gm);
    await handle(r, gm, { ...circle });
    expect(r.scenes[0].areas).toHaveLength(1);
    expect(r.scenes[0].areas![0].exp).toBeUndefined();
    await handle(r, gm, { ...circle, ttl: true, ttlSec: 20 });
    const temp = r.scenes[0].areas![1];
    expect(temp.ttl).toBe(20);
    expect(temp.exp).toBeGreaterThan(Date.now());
    vi.advanceTimersByTime(19_000);
    expect(r.scenes[0].areas).toHaveLength(2);
    vi.advanceTimersByTime(2_000);
    expect(r.scenes[0].areas).toHaveLength(1);
  });

  it('ttlSec é limitado a 3–120 s e, sem valor, vale 8 s', async () => {
    const log: ServerMsg[] = [],
      gm = mkClient('GM', 'gm', log),
      r = mkRoom(gm);
    await handle(r, gm, { ...circle, ttl: true });
    await handle(r, gm, { ...circle, ttl: true, ttlSec: 1 });
    await handle(r, gm, { ...circle, ttl: true, ttlSec: 9999 });
    expect(r.scenes[0].areas!.map((a) => a.ttl)).toEqual([8, 3, 120]);
  });

  it('removeArea: o autor e o Mestre apagam; outro jogador não', async () => {
    const log: ServerMsg[] = [],
      gm = mkClient('GM', 'gm', log),
      p1 = mkClient('PLAYER', 'p1', log),
      p2 = mkClient('PLAYER', 'p2', log),
      r = mkRoom(gm, p1, p2);
    await handle(r, p1, { ...circle });
    await handle(r, p1, { ...circle });
    const [a, b] = r.scenes[0].areas!;
    await handle(r, p2, { type: 'removeArea', id: a.id });
    expect(r.scenes[0].areas).toHaveLength(2); // não é dele
    await handle(r, p1, { type: 'removeArea', id: a.id });
    expect(r.scenes[0].areas!.map((x) => x.id)).toEqual([b.id]); // autor apagou
    await handle(r, gm, { type: 'removeArea', id: b.id });
    expect(r.scenes[0].areas).toHaveLength(0); // Mestre apagou
    await handle(r, gm, { type: 'removeArea', id: 'nao-existe' }); // id inexistente: ignora
    expect(log.some((m) => m.type === 'areas')).toBe(true);
  });
});
