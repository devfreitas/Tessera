import { describe, expect, it, vi } from 'vitest';
vi.mock('../server/core/db', () => ({ prisma: {} }));
import { fmtDuration } from '../src/shared/duration';
import { MIN_SESSION_SECS, sessionSeconds } from '../server/campaigns/sessionLog';

describe('sessionSeconds', () => {
  const t0 = 1_000_000_000;
  it('ignora sessão que não começou ou foi curta demais', () => {
    expect(sessionSeconds(undefined, t0)).toBeNull();
    expect(sessionSeconds(t0 - 30_000, t0)).toBeNull();
  });
  it('conta a partir do limite mínimo', () => {
    expect(sessionSeconds(t0 - MIN_SESSION_SECS * 1000, t0)).toBe(60);
    expect(sessionSeconds(t0 - 3 * 3600_000, t0)).toBe(10800);
  });
});

describe('fmtDuration', () => {
  it('formata minutos e horas', () => {
    expect(fmtDuration(10)).toBe('1 min');
    expect(fmtDuration(45 * 60)).toBe('45 min');
    expect(fmtDuration(3600)).toBe('1 h');
    expect(fmtDuration(3 * 3600 + 10 * 60)).toBe('3 h 10 min');
  });
});
