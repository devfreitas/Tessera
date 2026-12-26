import { describe, expect, it, vi } from 'vitest';
import type { ClientMsg, ServerMsg } from '../src/shared/types';
import type { Client, Room } from '../server/table/room';

vi.mock('../server/table/room', async (importOriginal) => {
  const real = await importOriginal<typeof import('../server/table/room')>();
  return { ...real, save: vi.fn() };
});
const { handleChat, handleHandout, handoutsFor, playersOf } = await import('../server/table/social');

const client = (role: 'GM' | 'PLAYER', pid: string, name = pid) => {
  const got: ServerMsg[] = [];
  const ws = {
    role,
    pidHash: pid,
    displayName: name,
    readyState: 1,
    send: (raw: string) => got.push(JSON.parse(raw) as ServerMsg),
  } as unknown as Client;
  return { ws, got };
};
const setup = () => {
  const gm = client('GM', 'gm', 'Mestre'),
    a = client('PLAYER', 'a', 'Ana'),
    b = client('PLAYER', 'b', 'Bia');
  const room = { chat: [], handouts: [], clients: new Set([gm.ws, a.ws, b.ws]), name: 'x' } as unknown as Room;
  return { room, gm, a, b };
};
const chat = (text: string, to?: string): Extract<ClientMsg, { type: 'chat' }> => ({ type: 'chat', text, to });
const types = (c: { got: ServerMsg[] }) => c.got.map((m) => m.type);

describe('chat', () => {
  it('mensagem pública chega a todos', () => {
    const { room, gm, a, b } = setup();
    handleChat(room, a.ws, chat('olá'));
    for (const c of [gm, a, b]) expect(types(c)).toEqual(['chat']);
  });

  it('sussurro do Mestre só chega ao jogador escolhido e ao próprio Mestre', () => {
    const { room, gm, a, b } = setup();
    handleChat(room, gm.ws, chat('segredo', 'a'));
    expect(types(a)).toEqual(['chat']);
    expect(types(gm)).toEqual(['chat']);
    expect(types(b)).toEqual([]);
  });

  it('jogador só sussurra para o Mestre (mesmo pedindo outro destino)', () => {
    const { room, gm, a, b } = setup();
    handleChat(room, a.ws, chat('psiu', 'b'));
    expect(types(gm)).toEqual(['chat']);
    expect(types(a)).toEqual(['chat']);
    expect(types(b)).toEqual([]);
  });

  it('ignora vazio, corta textos longos e limita o ritmo', () => {
    const { room, a } = setup();
    handleChat(room, a.ws, chat('   '));
    expect(a.got).toEqual([]);
    handleChat(room, a.ws, chat('x'.repeat(900)));
    expect((a.got[0] as { msg: { text: string } }).msg.text).toHaveLength(500);
    handleChat(room, a.ws, chat('de novo')); // dentro de 250 ms: descartada
    expect(a.got).toHaveLength(1);
  });

  it('lista jogadores online sem duplicar abas', () => {
    const { room, a } = setup();
    room.clients.add(client('PLAYER', 'a', 'Ana').ws);
    expect(
      playersOf(room)
        .map((p) => p.id)
        .sort(),
    ).toEqual(['a', 'b', 'gm']);
    void a;
  });
});

describe('handouts', () => {
  const save = (over: Record<string, unknown> = {}) =>
    ({ type: 'handoutSave', title: 'Mapa da cripta', kind: 'text', body: 'Pistas…', to: ['a'], ...over }) as Extract<
      ClientMsg,
      { type: 'handoutSave' }
    >;

  it('só o Mestre cria; jogador é ignorado', () => {
    const { room, a } = setup();
    handleHandout(room, a.ws, save());
    expect(room.handouts).toHaveLength(0);
  });

  it('cada jogador vê apenas o que foi compartilhado com ele, sem ver a lista de destinatários', () => {
    const { room, gm, a, b } = setup();
    handleHandout(room, gm.ws, save({ to: ['a'] }));
    handleHandout(room, gm.ws, save({ title: 'Para todos', to: 'all' }));
    handleHandout(room, gm.ws, save({ title: 'Rascunho', to: [] }));
    expect(handoutsFor(room, gm.ws)).toHaveLength(3);
    expect(handoutsFor(room, a.ws).map((h) => h.title)).toEqual(['Mapa da cripta', 'Para todos']);
    expect(handoutsFor(room, b.ws).map((h) => h.title)).toEqual(['Para todos']);
    expect(handoutsFor(room, a.ws).every((h) => h.to === 'all')).toBe(true);
  });

  it('editar mantém o id e excluir remove para todos', () => {
    const { room, gm, a } = setup();
    handleHandout(room, gm.ws, save());
    const id = room.handouts[0].id;
    handleHandout(room, gm.ws, save({ id, title: 'Novo título' }));
    expect(room.handouts).toHaveLength(1);
    expect(room.handouts[0].title).toBe('Novo título');
    handleHandout(room, gm.ws, { type: 'handoutDelete', id });
    expect(room.handouts).toHaveLength(0);
    expect(handoutsFor(room, a.ws)).toEqual([]);
  });

  it('rejeita título vazio e imagem que não seja raster em base64', () => {
    const { room, gm } = setup();
    handleHandout(room, gm.ws, save({ title: '  ' }));
    handleHandout(room, gm.ws, save({ kind: 'image', body: 'data:image/svg+xml;base64,AAAA' }));
    expect(room.handouts).toHaveLength(0);
    expect(gm.got.filter((m) => m.type === 'error')).toHaveLength(2);
  });
});
