// Portais entre cenários: o Mestre marca casas que levam a outro cenário (ex.: a porta de uma casa).
import type { Portal } from '../../shared/types';
import { esc, icons } from '../dom';
import { COLS, ROWS, S, letter, send } from '../state';
import { askChoice, askPortal } from '../ui/dialog';

const here = (): Portal[] => (S.master ? S.scenes.find((s) => s.id === S.current)?.portals || [] : []);

export function renderPortals(): void {
  const b = document.getElementById('board');
  if (!b) return;
  b.querySelectorAll('.portal').forEach((n) => n.remove());
  for (const p of here()) {
    const to = S.scenes.find((s) => s.id === p.to);
    const d = document.createElement('div');
    d.className = 'portal';
    d.style.left = `${(p.col / COLS) * 100}%`;
    d.style.top = `${(p.row / ROWS) * 100}%`;
    d.style.width = `${100 / COLS}%`;
    d.style.height = `${100 / ROWS}%`;
    d.title = `${p.name} (para ${to?.name || '?'})`;
    d.innerHTML = `<span data-lucide="door-open"></span><em>${esc(p.name)}</em>`;
    b.appendChild(d);
  }
  icons();
}

/** clique numa casa no modo Portais: cria, edita ou remove */
export async function portalClick(c: { col: number; row: number }): Promise<void> {
  const others = S.scenes.filter((s) => s.id !== S.current);
  if (!others.length) {
    await askChoice({
      title: 'Crie outro cenário',
      message:
        'Um portal leva a outro cenário. Crie o cenário de destino (por exemplo, o interior da casa) pelo botão “Novo”.',
      choices: [],
      cancelText: 'Entendi',
    });
    return;
  }
  const ex = here().find((p) => p.col === c.col && p.row === c.row);
  const cell = `${letter(c.col)}${c.row + 1}`;
  const r = await askPortal({
    scenes: others,
    cell,
    isNew: !ex,
    value: ex ? { name: ex.name, to: ex.to, tc: ex.tc, tr: ex.tr, cell: `${letter(ex.tc)}${ex.tr + 1}` } : undefined,
  });
  if (!r) return;
  if (r === 'del') {
    if (ex) send({ type: 'delPortal', id: ex.id });
    return;
  }
  send({ type: 'addPortal', name: r.name, col: c.col, row: c.row, to: r.to, tc: r.tc, tr: r.tr });
}

/** um peão parou numa passagem: o Mestre decide se leva */
export async function onPortalPrompt(m: { portalId: string; tokenId: string }): Promise<void> {
  const p = here().find((x) => x.id === m.portalId),
    t = S.tokens.find((x) => x.id === m.tokenId),
    to = p && S.scenes.find((s) => s.id === p.to);
  if (!p || !t || !to) return;
  const party = S.tokens.filter((x) => !x.staged && x.owner && x.id !== t.id).length;
  const a = await askChoice({
    title: `Levar ${t.name} para “${to.name}”?`,
    message: `${t.name} parou em “${p.name}”. A mesa passará a mostrar o cenário de destino.`,
    choices: [
      { label: `Levar só ${t.name}`, value: 'one', primary: true },
      ...(party ? [{ label: `Levar ${t.name} e o grupo (${party} outros)`, value: 'group' }] : []),
    ],
  });
  if (a) send({ type: 'usePortal', portalId: p.id, tokenId: t.id, group: a === 'group' });
}
