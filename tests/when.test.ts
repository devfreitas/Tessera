import { describe, expect, it } from 'vitest';
import { sinceLabel } from '../src/utils/when';

describe('sinceLabel', () => {
  const now = new Date(2026, 11, 23, 0, 30);
  it('conta dias do calendário', () => {
    expect(sinceLabel(new Date(2026, 11, 23, 0, 1).toISOString(), now)).toBe('Hoje');
    expect(sinceLabel(new Date(2026, 11, 22, 23, 50).toISOString(), now)).toBe('Ontem');
    expect(sinceLabel(new Date(2026, 11, 18, 20).toISOString(), now)).toBe('Há 5 dias');
    expect(sinceLabel(new Date(2026, 9, 1).toISOString(), now)).toBe('01/10/2026');
  });
});
