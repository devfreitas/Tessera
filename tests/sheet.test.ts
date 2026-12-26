import { describe, expect, it } from 'vitest';
import { DEFAULT_ATTRS, SHEET_LIMITS, emptySheet, sanitizeSheet } from '../server/table/sheet';
import { attrMod, fmtMod } from '../src/shared/sheet';

describe('sanitizeSheet', () => {
  it('entrada inválida vira ficha vazia segura', () => {
    for (const bad of [null, undefined, 'x', 5, [], {}]) {
      const s = sanitizeSheet(bad);
      expect(s.attrs).toEqual([]);
      expect(s.skills).toEqual([]);
      expect(s.items).toEqual([]);
      expect(s.cls).toBe('');
      expect(s.notes).toBe('');
    }
  });
  it('limita quantidades, tamanhos e faixas numéricas', () => {
    const s = sanitizeSheet({
      cls: 'x'.repeat(200),
      level: 9999,
      attrs: Array.from({ length: 50 }, (_, i) => ({ name: 'A' + i, value: 1e9 })),
      skills: Array.from({ length: 99 }, () => ({ name: 'p', bonus: -1e9 })),
      items: Array.from({ length: 99 }, () => ({ name: 'i', qty: 1e12, note: 'n'.repeat(999) })),
      notes: 'z'.repeat(9999),
    });
    expect(s.cls.length).toBe(40);
    expect(s.level).toBe(99);
    expect(s.attrs.length).toBe(SHEET_LIMITS.attrs);
    expect(s.attrs[0].value).toBe(99);
    expect(s.skills.length).toBe(SHEET_LIMITS.skills);
    expect(s.skills[0].bonus).toBe(-99);
    expect(s.items.length).toBe(SHEET_LIMITS.items);
    expect(s.items[0].qty).toBe(9999);
    expect(s.items[0].note.length).toBe(120);
    expect(s.notes.length).toBe(SHEET_LIMITS.notes);
  });
  it('descarta linhas sem nome e ignora campos extras', () => {
    const s = sanitizeSheet({ attrs: [{ name: '  ', value: 3 }, { name: 'FOR', value: '14', evil: 1 }, null, 7] });
    expect(s.attrs).toEqual([{ name: 'FOR', value: 14 }]);
  });
  it('ficha vazia traz os seis atributos padrão', () => {
    expect(emptySheet().attrs.map((a) => a.name)).toEqual(DEFAULT_ATTRS);
  });
});

describe('modificador de atributo', () => {
  it('segue floor((v-10)/2)', () => {
    expect([1, 8, 9, 10, 11, 15, 20].map(attrMod)).toEqual([-5, -1, -1, 0, 0, 2, 5]);
    expect(fmtMod(2)).toBe('+2');
    expect(fmtMod(0)).toBe('+0');
    expect(fmtMod(-1)).toBe('-1');
  });
});
