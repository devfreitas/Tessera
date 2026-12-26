import { describe, expect, it } from 'vitest';
import { labelsFor, shapeOf, simulate } from '../src/board/dice/dice3d';

describe('dados 3D', () => {
  for (const sides of [4, 6, 8, 10, 12, 20]) {
    it(`d${sides}: ${sides} faces, numeração completa e faces opostas somam ${sides + 1} (exceto d4)`, () => {
      const sh = shapeOf(sides);
      expect(sh.faces.length).toBe(sides);
      expect([...sh.labels].sort((a, b) => a - b)).toEqual(Array.from({ length: sides }, (_, i) => i + 1));
      if (sides > 4)
        sh.faces.forEach((f, i) => {
          const o = sh.faces.findIndex((g) => g.n.dot(f.n) < -0.999);
          expect(sh.labels[i] + sh.labels[o]).toBe(sides + 1);
        });
    });
    it(`d${sides}: a face de cima passa a mostrar o valor sorteado`, () => {
      const sim = simulate([{ sides, v: 1, sign: 1, kept: true }], 1, 14, 8);
      expect(sim.frames).toBeGreaterThan(20);
      for (let want = 1; want <= sides; want++) {
        const l = labelsFor(sides, sim.top[0], want);
        expect(l[sim.top[0]]).toBe(want);
        expect([...l].sort((a, b) => a - b)).toEqual(Array.from({ length: sides }, (_, i) => i + 1));
      }
    });
  }
});
