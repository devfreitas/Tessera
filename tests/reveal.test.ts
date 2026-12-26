import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RollEntry, ServerMsg } from '../src/shared/types';
import type { Client, Room } from '../server/table/room';
import { cancelReveal, revealRoll, scheduleReveal } from '../server/table/reveal';

const client = (role: 'GM' | 'PLAYER') => {
  const got: ServerMsg[] = [];
  const ws = {
    role,
    readyState: 1,
    send: (raw: string) => got.push(JSON.parse(raw) as ServerMsg),
  } as unknown as Client;
  return { ws, got };
};
const roll = (over: Partial<RollEntry> = {}): RollEntry => ({
  id: 'r1',
  who: 'Mestre',
  expr: '1d20',
  detail: '1d20[17]',
  total: 17,
  dice: [],
  mod: 0,
  secret: true,
  ts: 0,
  ...over,
});

function setup(entry = roll()) {
  const gm = client('GM'),
    p1 = client('PLAYER');
  const room = { rolls: [entry], clients: new Set([gm.ws, p1.ws]) } as unknown as Room;
  return { room, gm, p1, entry };
}

describe('revelar rolagem secreta', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('revelar agora torna a rolagem pública e avisa todos', () => {
    const { room, gm, p1, entry } = setup();
    expect(scheduleReveal(room, 'r1', 0)).toBe(true);
    expect(entry.secret).toBe(false);
    expect(entry.revealed).toBe(true);
    for (const c of [gm, p1]) expect(c.got).toEqual([{ type: 'rollReveal', roll: entry }]);
  });

  it('agendada: só o Mestre é avisado do agendamento; os jogadores nada recebem até a hora', () => {
    const { room, gm, p1, entry } = setup();
    scheduleReveal(room, 'r1', 10);
    expect(entry.secret).toBe(true);
    expect(entry.revealAt).toBeGreaterThan(Date.now());
    expect(gm.got.map((m) => m.type)).toEqual(['rollUpdate']);
    expect(p1.got).toEqual([]);
    vi.advanceTimersByTime(9_999);
    expect(p1.got).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(p1.got.map((m) => m.type)).toEqual(['rollReveal']);
    expect(entry.revealAt).toBeUndefined();
  });

  it('cancelar impede a revelação', () => {
    const { room, p1, entry } = setup();
    scheduleReveal(room, 'r1', 5);
    expect(cancelReveal(room, 'r1')).toBe(true);
    vi.advanceTimersByTime(60_000);
    expect(entry.secret).toBe(true);
    expect(entry.revealAt).toBeUndefined();
    expect(p1.got).toEqual([]);
  });

  it('reagendar substitui o agendamento anterior (só uma revelação)', () => {
    const { room, p1 } = setup();
    scheduleReveal(room, 'r1', 5);
    scheduleReveal(room, 'r1', 30);
    vi.advanceTimersByTime(5_000);
    expect(p1.got).toEqual([]);
    vi.advanceTimersByTime(25_000);
    expect(p1.got.filter((m) => m.type === 'rollReveal')).toHaveLength(1);
  });

  it('o atraso é limitado a 5 minutos e valores inválidos viram "agora"', () => {
    const a = setup();
    scheduleReveal(a.room, 'r1', 99_999);
    expect(a.entry.revealAt! - Date.now()).toBe(300_000);
    const b = setup();
    scheduleReveal(b.room, 'r1', Number.NaN);
    expect(b.entry.revealed).toBe(true);
  });

  it('não revela rolagem pública, inexistente ou já revelada', () => {
    const pub = setup(roll({ secret: false }));
    expect(scheduleReveal(pub.room, 'r1', 0)).toBe(false);
    expect(scheduleReveal(pub.room, 'nao-existe', 0)).toBe(false);
    const s = setup();
    expect(revealRoll(s.room, 'r1')).toBe(true);
    expect(revealRoll(s.room, 'r1')).toBe(false);
    expect(s.p1.got).toHaveLength(1);
  });

  it('sala encerrada não envia nada', () => {
    const { room, p1 } = setup();
    (room as { closed?: boolean }).closed = true;
    expect(revealRoll(room, 'r1')).toBe(false);
    expect(p1.got).toEqual([]);
  });
});
