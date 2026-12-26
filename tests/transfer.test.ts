import { describe, expect, it, vi } from 'vitest';
vi.mock('../server/table/room', async () => {
  let n = 0;
  return { uid: () => `id${++n}`, save: vi.fn(), sceneTokens: vi.fn() };
});
import { FILE_FORMAT, FILE_VERSION, buildExport, sanitizeImport } from '../server/campaigns/transfer';

const png = 'data:image/png;base64,iVBORw0KGgo=';
const file = (over: Record<string, unknown> = {}) => ({
  format: FILE_FORMAT,
  version: FILE_VERSION,
  name: 'Minha Campanha',
  theme: 'cyberpunk',
  current: 's2',
  scenes: [
    {
      id: 's1',
      name: 'Taverna',
      fog: [1, 2, 2, -4, 99999, 'x'],
      notes: 'n',
      tokens: [
        {
          id: 't1',
          gid: 'g1',
          name: 'Aria',
          color: '#ff0000',
          col: 3,
          row: 4,
          size: 1,
          owner: 'dono',
          ownerName: 'Fulano',
          hp: 10,
          maxHp: 12,
          conds: ['fire', 'x'],
          hidden: true,
        },
      ],
    },
    {
      id: 's2',
      name: 'Masmorra',
      fog: [],
      tokens: [{ id: 't9', gid: 'g1', name: 'Aria', color: 'bad', col: 500, row: -5, size: 9 }],
    },
  ],
  images: { s1: png, s2: 'javascript:alert(1)' },
  handouts: [
    { id: 'h1', title: 'Mapa', kind: 'image', body: png, to: ['jogador1'] },
    { id: 'h2', title: 'Carta', kind: 'text', body: 'olá', to: 'all' },
    { id: 'h3', title: '', kind: 'text', body: 'sem título', to: 'all' },
    { id: 'h4', title: 'Img ruim', kind: 'image', body: '<svg onload=1>', to: 'all' },
  ],
  sheets: { g1: { cls: 'Maga', level: 3, attrs: [{ name: 'INT', value: 16 }] }, gX: { cls: 'órfã' } },
  ...over,
});

describe('sanitizeImport', () => {
  it('rejeita arquivos que não são do Tessera', () => {
    expect(() => sanitizeImport(null)).toThrow(/não é uma campanha/);
    expect(() => sanitizeImport({ format: 'outro' })).toThrow(/não é uma campanha/);
    expect(() => sanitizeImport(file({ version: 99 }))).toThrow(/Versão/);
    expect(() => sanitizeImport(file({ scenes: [] }))).toThrow(/nenhum cenário/);
  });

  it('regenera ids e zera dono dos peões', () => {
    const c = sanitizeImport(file());
    const t = c.scenes[0].tokens[0];
    expect(t.id).not.toBe('t1');
    expect(c.scenes[0].id).not.toBe('s1');
    expect(t.owner).toBeNull();
    expect(t.ownerName).toBeNull();
    expect(t.hidden).toBe(true);
    expect(t.conds).toEqual(['fire']);
    expect(t.hp).toBe(10);
    expect(t.maxHp).toBe(12);
  });

  it('saneia números, cor e névoa', () => {
    const c = sanitizeImport(file());
    expect(c.scenes[0].fog).toEqual([1, 2]);
    const t = c.scenes[1].tokens[0];
    expect(t.color).toBe('#e74c3c');
    expect(t.size).toBe(3);
    expect(t.col).toBeLessThanOrEqual(20);
    expect(t.row).toBe(0);
  });

  it('mantém a mesma persona entre cenários e leva a ficha junto', () => {
    const c = sanitizeImport(file());
    const g1 = c.scenes[0].tokens[0].gid,
      g2 = c.scenes[1].tokens[0].gid;
    expect(g1).toBeTruthy();
    expect(g1).toBe(g2);
    expect(c.sheets[g1!].cls).toBe('Maga');
    expect(Object.keys(c.sheets)).toHaveLength(1); // ficha órfã descartada
  });

  it('remapeia cenário atual e só aceita imagens válidas', () => {
    const c = sanitizeImport(file());
    expect(c.current).toBe(c.scenes[1].id);
    expect(Object.keys(c.images)).toEqual([c.scenes[0].id]);
  });

  it('documentos: descarta inválidos e zera destinatários específicos', () => {
    const c = sanitizeImport(file());
    expect(c.handouts.map((h) => h.title)).toEqual(['Mapa', 'Carta']);
    expect(c.handouts[0].to).toEqual([]);
    expect(c.handouts[1].to).toBe('all');
  });

  it('tema e nome inválidos caem no padrão', () => {
    const c = sanitizeImport(file({ theme: '<x>', name: ' ' }));
    expect(c.theme).toBe('classic');
    expect(c.name).toBe('Campanha importada');
  });

  it('respeita os limites de cenários e peões', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({
      id: 'a' + i,
      name: 'c',
      fog: [],
      tokens: Array.from({ length: 200 }, (_, j) => ({ id: `${i}-${j}`, name: 'p' })),
    }));
    const c = sanitizeImport(file({ scenes: many }));
    expect(c.scenes.length).toBe(10);
    expect(c.scenes[0].tokens.length).toBe(60);
  });

  it('chaves perigosas em sheets/images não poluem o protótipo', () => {
    const c = sanitizeImport(
      JSON.parse(
        '{"format":"tessera-campaign","version":1,"scenes":[{"id":"__proto__","tokens":[{"id":"constructor","name":"x"}]}],"sheets":{"__proto__":{"cls":"x"}},"images":{"__proto__":"x"}}',
      ),
    );
    expect(({} as Record<string, unknown>).cls).toBeUndefined();
    expect(c.scenes).toHaveLength(1);
  });
});

describe('buildExport', () => {
  it('descarta áreas temporárias e guarda o formato', () => {
    const f = buildExport(
      {
        scenes: [{ id: 'a', name: 'A', fog: [], tokens: [], areas: [{ id: 'z' } as never] }],
        current: 'a',
        handouts: [],
        sheets: {},
      },
      'N',
      'horror',
      {},
    );
    expect(f.format).toBe(FILE_FORMAT);
    expect(f.scenes[0].areas).toBeUndefined();
    expect(JSON.parse(JSON.stringify(f)).scenes[0].areas).toBeUndefined();
  });
});
