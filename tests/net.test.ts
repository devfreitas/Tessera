import { describe, expect, it, vi } from 'vitest';
import { allowMessage, canSee } from '../server/table/net';
import type { Client, Room } from '../server/table/room';
import { COLS } from '../src/shared/constants';
import type { Token } from '../src/shared/types';

const client = (over: Partial<Client> = {}) =>
  ({ close: vi.fn(), role: 'PLAYER', pidHash: 'me', ...over }) as unknown as Client;

const token = (over: Partial<Token> = {}): Token => ({
  id: 't',
  name: 'T',
  color: '#ffffff',
  col: 2,
  row: 2,
  size: 1,
  owner: 'other',
  ownerName: null,
  ...over,
});

const room = (fog: number[] = []): Room =>
  ({ scenes: [{ id: 's', name: 'S', fog, tokens: [] }], current: 's' }) as unknown as Room;

describe('canSee', () => {
  it('o Mestre vê tudo', () => {
    const t = token({ hidden: true });
    expect(canSee(room([2 * COLS + 2]), client({ role: 'GM' }), t)).toBe(true);
  });
  it('jogador não vê peão escondido de outro', () => {
    expect(canSee(room(), client(), token({ hidden: true }))).toBe(false);
  });
  it('jogador vê o próprio peão mesmo escondido ou sob neblina', () => {
    const t = token({ owner: 'me', hidden: true });
    expect(canSee(room([2 * COLS + 2]), client(), t)).toBe(true);
  });
  it('peão de outro sob neblina fica invisível; fora dela, visível', () => {
    expect(canSee(room([2 * COLS + 2]), client(), token())).toBe(false);
    expect(canSee(room([0]), client(), token())).toBe(true);
  });
  it('peão grande só some se todas as células estiverem sob neblina', () => {
    const t = token({ size: 2 });
    const full = [2, 3].flatMap((r) => [2, 3].map((c) => r * COLS + c));
    expect(canSee(room(full), client(), t)).toBe(false);
    expect(canSee(room(full.slice(1)), client(), t)).toBe(true);
  });
});

describe('allowMessage', () => {
  it('permite até 60 mensagens por segundo e descarta o excedente', () => {
    const ws = client();
    const ok = Array.from({ length: 70 }, () => allowMessage(ws, 1000));
    expect(ok.filter(Boolean)).toHaveLength(60);
    expect(allowMessage(ws, 2500)).toBe(true); // nova janela
  });
  it('desconecta quem estoura o limite em janelas seguidas', () => {
    const ws = client();
    let t = 1000;
    for (let w = 0; w < 7; w++, t += 1000) for (let i = 0; i < 70; i++) allowMessage(ws, t);
    expect(ws.close).toHaveBeenCalled();
  });
  it('tráfego normal nunca é cortado', () => {
    const ws = client();
    for (let t = 0; t < 20_000; t += 1000) for (let i = 0; i < 30; i++) expect(allowMessage(ws, t + 1)).toBe(true);
    expect(ws.close).not.toHaveBeenCalled();
  });
});
