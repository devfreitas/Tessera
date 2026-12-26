import { describe, expect, it } from 'vitest';
import { rollDice } from '../server/table/dice';
import { sanitizeMacros } from '../server/table/macros';
import { MACRO_LIMITS, bumpExpr, isValidExpr } from '../src/shared/macro';

const SAMPLES = [
  '1d20+5',
  '2d6+3',
  '2d20kh1',
  '4d6kl3-1',
  'd20',
  '1d20 + 5',
  '5',
  '',
  'abc',
  '1d1',
  '1d20++5',
  '51d6',
  '2d6kh3',
  '1d20+',
  '1d2000',
  '+5',
  '1d20-1d4',
  '1d20+1d20+1d20+1d20+1d20+1d20+1d20+1d20+1d20+1d20+1d20',
  'x'.repeat(61),
  '2d6 3',
];
let n = 0;
const ids = () => `gen${++n}`;

describe('isValidExpr', () => {
  it('concorda com o rolador do servidor', () => {
    for (const e of SAMPLES) expect([e, isValidExpr(e)]).toEqual([e, rollDice(e) !== null]);
  });
});

describe('bumpExpr', () => {
  it('soma ao bônus fixo no fim', () => {
    expect(bumpExpr('1d20+5', 1)).toBe('1d20+6');
    expect(bumpExpr('1d20+5', -1)).toBe('1d20+4');
    expect(bumpExpr('1d20 + 5', 2)).toBe('1d20+7');
  });
  it('cria, atravessa o zero e remove o bônus', () => {
    expect(bumpExpr('2d6', 2)).toBe('2d6+2');
    expect(bumpExpr('1d20-1', 1)).toBe('1d20');
    expect(bumpExpr('1d20', -1)).toBe('1d20-1');
  });
  it('não confunde o k do kh/kl com bônus', () => {
    expect(bumpExpr('2d20kh1', 1)).toBe('2d20kh1+1');
  });
  it('devolve a fórmula original se o resultado ficar inválido', () => {
    expect(bumpExpr('', 1)).toBe('');
    expect(bumpExpr('x'.repeat(40) + '+1', 1)).toBe('x'.repeat(40) + '+1');
  });
});

describe('sanitizeMacros', () => {
  it('descarta lixo e fórmulas inválidas', () => {
    expect(sanitizeMacros('x', ids)).toEqual([]);
    const l = sanitizeMacros(
      [
        null,
        5,
        { name: '', expr: '1d20' },
        { name: 'Ruim', expr: 'abc' },
        { name: 'Ok', expr: ' 1d20 + 5 ', id: 'a1' },
      ],
      ids,
    );
    expect(l).toEqual([{ id: 'a1', name: 'Ok', expr: '1d20+5' }]);
  });
  it('limita quantidade, nome e repete ids só uma vez', () => {
    const many = Array.from({ length: 80 }, (_, i) => ({
      id: 'dup',
      name: 'n'.repeat(99),
      expr: '1d6' + (i ? '+1' : ''),
    }));
    const l = sanitizeMacros(many, ids);
    expect(l.length).toBe(MACRO_LIMITS.count);
    expect(l[0].name.length).toBe(MACRO_LIMITS.name);
    expect(new Set(l.map((m) => m.id)).size).toBe(l.length);
  });
});
