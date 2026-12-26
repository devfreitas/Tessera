import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, THEMES, isThemeId } from '../src/shared/themes';

describe('temas de campanha', () => {
  it('o tema padrão existe na lista', () => {
    expect(isThemeId(DEFAULT_THEME)).toBe(true);
  });
  it('ids são únicos e cabem no campo do banco (24)', () => {
    const ids = THEMES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.length).toBeLessThanOrEqual(24);
  });
  it('rejeita valores inválidos', () => {
    for (const v of ['', 'neon', null, undefined, 42, '__proto__']) expect(isThemeId(v)).toBe(false);
  });
  it('todo tema tem CSS correspondente em themes.css', async () => {
    const css = (await import('node:fs')).readFileSync('src/board/styles/themes.css', 'utf8');
    for (const t of THEMES) if (t.id !== 'classic') expect(css).toMatch(new RegExp(`\\[data-theme=['"]${t.id}['"]\\]`));
  });
});
