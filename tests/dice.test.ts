import { describe, expect, it } from 'vitest';
import { rollDice } from '../server/table/dice';

describe('rollDice', () => {
  it('rola 1d20 dentro do intervalo', () => {
    for (let i = 0; i < 200; i++) {
      const r = rollDice('1d20')!;
      expect(r.total).toBeGreaterThanOrEqual(1);
      expect(r.total).toBeLessThanOrEqual(20);
      expect(r.dice).toHaveLength(1);
    }
  });

  it('aceita "d20" sem quantidade e ignora espaços/maiúsculas', () => {
    expect(rollDice(' D20 + 5 ')).not.toBeNull();
  });

  it('soma modificadores fixos', () => {
    const r = rollDice('2d6+3-1')!;
    expect(r.mod).toBe(2);
    expect(r.total).toBe(r.dice[0].rolls.reduce((a, b) => a + b, 0) + 2);
  });

  it('constante pura não gera dados', () => {
    const r = rollDice('7')!;
    expect(r.total).toBe(7);
    expect(r.dice).toHaveLength(0);
  });

  it('kh/kl mantém só os maiores/menores', () => {
    for (let i = 0; i < 100; i++) {
      const hi = rollDice('2d20kh1')!;
      expect(hi.total).toBe(Math.max(...hi.dice[0].rolls));
      const lo = rollDice('4d6kl3')!;
      const sorted = [...lo.dice[0].rolls].sort((a, b) => a - b);
      expect(lo.total).toBe(sorted[0] + sorted[1] + sorted[2]);
      expect(lo.dice[0].kept).toHaveLength(3);
    }
  });

  it('termos subtraídos entram com sinal negativo', () => {
    const r = rollDice('10-1d4')!;
    expect(r.total).toBeGreaterThanOrEqual(6);
    expect(r.total).toBeLessThanOrEqual(9);
  });

  it.each([
    ['', 'vazia'],
    ['abc', 'texto'],
    ['1d', 'sem faces'],
    ['0d6', 'zero dados'],
    ['51d6', 'dados demais'],
    ['1d1', 'dado de 1 face'],
    ['1d1001', 'faces demais'],
    ['2d6kh3', 'manter mais que rolou'],
    ['1d6 1d6', 'termos sem operador'],
    ['1+1+1+1+1+1+1+1+1+1+1', 'termos demais'],
    ['1d6+', 'operador solto'],
    ['x'.repeat(61), 'expressão longa'],
  ])('rejeita expressão inválida: %s (%s)', (expr) => {
    expect(rollDice(expr)).toBeNull();
  });

  it('rejeita entradas que não são texto', () => {
    expect(rollDice(undefined)).toBeNull();
    expect(rollDice(null)).toBeNull();
  });
});
