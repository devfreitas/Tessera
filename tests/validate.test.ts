import { describe, expect, it } from 'vitest';
import { clamp, clean, okColor, okImg } from '../server/core/validate';

describe('clamp', () => {
  it('limita ao intervalo e arredonda para baixo', () => {
    expect(clamp(5.9, 0, 10)).toBe(5);
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(99, 0, 10)).toBe(10);
  });
  it('trata lixo como 0', () => {
    expect(clamp('abc', 0, 10)).toBe(0);
    expect(clamp(undefined, 1, 10)).toBe(1);
    expect(clamp(NaN, 0, 10)).toBe(0);
  });
});

describe('clean', () => {
  it('corta em 24 caracteres e remove espaços das pontas', () => {
    expect(clean('  Aragorn  ')).toBe('Aragorn');
    expect(clean('a'.repeat(40))).toHaveLength(24);
    expect(clean(null)).toBe('');
  });
});

describe('okColor', () => {
  it('aceita só #rrggbb', () => {
    expect(okColor('#f59e0b')).toBe(true);
    expect(okColor('#F59E0B')).toBe(true);
    expect(okColor('red')).toBe(false);
    expect(okColor('#fff')).toBe(false);
    expect(okColor('#f59e0b; background:url(x)')).toBe(false);
    expect(okColor(123)).toBe(false);
  });
});

describe('okImg', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  it('aceita imagens raster em base64', () => {
    expect(okImg(png, 1000)).toBe(true);
    expect(okImg('data:image/jpeg;base64,/9j/4AAQSkZJRg==', 1000)).toBe(true);
    expect(okImg('data:image/webp;base64,UklGRg==', 1000)).toBe(true);
  });
  it('rejeita SVG, outros esquemas e conteúdo que escapa do url()', () => {
    expect(okImg('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', 1000)).toBe(false);
    expect(okImg('data:image/svg+xml,<svg onload=alert(1)>', 1000)).toBe(false);
    expect(okImg('https://exemplo.com/a.png', 1000)).toBe(false);
    expect(okImg('data:image/png;base64,AAAA) ; background:url(//evil', 1000)).toBe(false);
    expect(okImg('data:image/png;base64,AAAA"onerror="x', 1000)).toBe(false);
  });
  it('respeita o tamanho máximo e o tipo', () => {
    expect(okImg(png, 10)).toBe(false);
    expect(okImg(42, 1000)).toBe(false);
  });
});
