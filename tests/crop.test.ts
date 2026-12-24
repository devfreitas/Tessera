import { describe, expect, it } from 'vitest';
import { CROP_MAX_ZOOM, clampCrop, cropRect } from '../src/utils/crop';

describe('enquadramento da foto', () => {
  it('sem ajuste, pega o quadrado central', () => {
    expect(cropRect({ zoom: 1, x: 0, y: 0 }, 800, 600, 240)).toEqual({ sx: 100, sy: 0, side: 600 });
  });
  it('não deixa sobrar vazio nem passar do zoom máximo', () => {
    // paisagem com zoom 1: anda na horizontal, nunca na vertical
    expect(clampCrop({ zoom: 0.2, x: 999, y: 999 }, 800, 600, 240)).toEqual({ zoom: 1, x: 40, y: 0 });
    expect(clampCrop({ zoom: 99, x: 0, y: 0 }, 800, 600, 240).zoom).toBe(CROP_MAX_ZOOM);
  });
  it('arrastar até o limite encosta na borda da imagem', () => {
    const c = clampCrop({ zoom: 2, x: 1000, y: -1000 }, 800, 600, 240);
    const r = cropRect(c, 800, 600, 240);
    expect(r.sx).toBeCloseTo(0);
    expect(r.sy + r.side).toBeCloseTo(600);
  });
});
