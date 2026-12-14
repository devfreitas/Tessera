import { describe, expect, it } from 'vitest';
import { COND_LABEL, COND_OK } from '../src/shared/constants';

describe('condições dos tokens', () => {
  it('toda condição tem um nome legível', () => {
    for (const c of COND_OK) expect(COND_LABEL[c]).toBeTruthy();
  });
  it('não há condições repetidas', () => {
    expect(new Set(COND_OK).size).toBe(COND_OK.length);
  });
});
