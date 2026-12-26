// Documentos da mesa (handouts): texto ou imagem que o Mestre revela a todos ou a jogadores escolhidos.
import type { Handout } from '../../shared/types';
import { $, esc, icons, toast } from '../dom';
import { askConfirm } from '../ui/dialog';
import { initArchive, saveEntry, showArchiveTab } from './archive';
import { compose, type Dest, modal } from './compose';
import { isToolOn } from '../ui/settings';
import { closePanel, togglePanel } from '../ui/panels';
import { S, send } from '../state';

let list: Handout[] = [];
let known: Set<string> | null = null; // ids já vistos (para avisar de documentos novos)
let unseen = new Set<string>();

function audience(h: Handout): string {
  if (h.to === 'all') return 'Todos';
  if (!h.to.length) return 'Rascunho';
  return h.to.length === 1 ? '1 jogador' : `${h.to.length} jogadores`;
}

function render(): void {
  const el = $('hoList');
  el.innerHTML = list.length
    ? list
        .map(
          (h) => `
    <div class="hoi ${unseen.has(h.id) ? 'new' : ''}" data-id="${esc(h.id)}">
      <button type="button" class="hov" data-act="view" title="Abrir">
        <span data-lucide="${h.kind === 'image' ? 'image' : 'file-text'}"></span>
        <span class="hot"><b>${esc(h.title)}</b>${S.master ? `<small class="aud ${h.to === 'all' ? 'all' : h.to.length ? '' : 'draft'}">${audience(h)}</small>` : unseen.has(h.id) ? '<small class="aud all">Novo</small>' : ''}</span>
      </button>
      ${
        S.master
          ? `<button type="button" data-act="edit" title="Editar / compartilhar"><span data-lucide="pencil"></span></button>
      <button type="button" data-act="del" class="del" title="Excluir"><span data-lucide="trash-2"></span></button>`
          : ''
      }
    </div>`,
        )
        .join('')
    : `<div class="cempty">${S.master ? 'Nenhum documento. Use Criar para revelar pistas, cartas e mapas.' : 'O Mestre ainda não compartilhou documentos.'}</div>`;
  const b = $('hoBadge');
  b.hidden = unseen.size === 0 || S.master;
  b.textContent = String(unseen.size);
  icons();
}

export function setHandouts(next: Handout[]): void {
  const ids = new Set(next.map((h) => h.id));
  if (known && !S.master) {
    for (const h of next)
      if (!known.has(h.id)) {
        unseen.add(h.id);
        toast(`Novo documento: <b>${esc(h.title)}</b>`);
      }
  }
  known = ids;
  unseen = new Set([...unseen].filter((id) => ids.has(id)));
  list = next;
  render();
}

function view(h: Handout): void {
  unseen.delete(h.id);
  render();
  const body =
    h.kind === 'image'
      ? `<img class="ho-img" src="${esc(h.body)}" alt="${esc(h.title)}">`
      : `<div class="ho-text">${esc(h.body)}</div>`;
  const { box, close } = modal(
    `<h3>${esc(h.title)}</h3>${body}<div class="dlg-actions"><button type="button" data-x class="pri">Fechar</button></div>`,
    true,
  );
  box.querySelector('[data-x]')?.addEventListener('click', close);
}

const edit = (h: Handout): void => compose({ dest: 'mesa', handout: h, saveEntry });

// ---------- abas do painel Documentos ----------
let current: Dest = 'mesa';

function showTab(next: Dest): void {
  if (next === 'mesa' && !isToolOn('handouts')) next = 'STORY'; // o Mestre desligou os documentos da mesa
  current = next;
  document.querySelectorAll<HTMLElement>('[data-doc]').forEach((b) => {
    const on = b.dataset.doc === next;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', String(on));
  });
  $('hoList').hidden = next !== 'mesa';
  showArchiveTab(next === 'mesa' ? null : next);
}

export function initHandouts(): void {
  $('hoBtn').onclick = () => {
    if (togglePanel('hoPanel')) {
      render();
      showTab(unseen.size && !S.master ? 'mesa' : current);
    }
  };
  $('hoX').onclick = () => closePanel('hoPanel');
  // o destino já vem marcado com a aba em que a pessoa está
  $('hoNew').onclick = () =>
    compose({
      dest: !S.master && (current === 'mesa' || current === 'STORY') ? 'CHARACTER' : current,
      saveEntry,
      onDone: showTab,
    });
  document.querySelectorAll<HTMLElement>('[data-doc]').forEach((b) => {
    b.onclick = () => showTab(b.dataset.doc as Dest);
  });
  $('hoList').addEventListener('click', async (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('.hoi');
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    const h = list.find((x) => x.id === row?.dataset.id);
    if (!h || !act) return;
    if (act === 'view') view(h);
    else if (act === 'edit') edit(h);
    else if (
      act === 'del' &&
      (await askConfirm({
        title: 'Excluir documento',
        message: `“${h.title}” some para todos os jogadores.`,
        confirmText: 'Excluir',
        danger: true,
      }))
    )
      send({ type: 'handoutDelete', id: h.id });
  });
  initArchive();
  render();
}
