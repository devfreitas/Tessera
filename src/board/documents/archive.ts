// Abas História, Personagens e Galeria do painel Documentos (dados do arquivo da campanha, via API).
import { canEditEntry, type ArchiveEntry, type ArchiveKind } from '../../shared/archive';
import { $, esc, icons, toast } from '../dom';
import { askConfirm } from '../ui/dialog';
import { compose, modal } from './compose';
import { isPanelOpen } from '../ui/panels';
import { S } from '../state';

let entries: ArchiveEntry[] | null = null; // null = ainda não carregado (ou desatualizado)
let tab: ArchiveKind | null = null; // aba visível; null = aba "Mesa"
let error = '';
let request = 0;

const url = (id = '') =>
  `/api/campaigns/${encodeURIComponent(S.campaignId ?? '')}/archive${id ? `/${encodeURIComponent(id)}` : ''}`;

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : ((await res.json().catch(() => null)) as { message?: string } | null);
  if (!res.ok) throw new Error(data?.message || 'Não foi possível concluir. Tente de novo.');
  return data as T;
}

async function load(): Promise<void> {
  if (!S.campaignId) return;
  const mine = ++request;
  try {
    const data = await call<{ entries: ArchiveEntry[] }>(url());
    if (mine !== request) return;
    entries = data.entries;
    error = '';
  } catch (e) {
    if (mine !== request) return;
    error = (e as Error).message;
  }
  render();
}

export async function saveEntry(entry: ArchiveEntry | undefined, body: object): Promise<void> {
  await call(url(entry?.id), entry ? 'PATCH' : 'POST', body);
  await load();
}

const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
const oldestFirst = (a: ArchiveEntry, b: ArchiveEntry) => a.createdAt.localeCompare(b.createdAt);
const EMPTY: Record<ArchiveKind, [string, string]> = {
  STORY: [
    'Nenhum capítulo ainda. Use Criar para escrever o primeiro.',
    'Quando o Mestre publicar um capítulo, ele aparece aqui.',
  ],
  CHARACTER: [
    'Ninguém se apresentou ainda. Use Criar para apresentar um personagem.',
    'Ninguém se apresentou ainda. Use Criar para apresentar o seu personagem.',
  ],
  PHOTO: [
    'A galeria está vazia. Use Criar para publicar uma imagem.',
    'A galeria está vazia. Use Criar para publicar uma imagem.',
  ],
};

const tools = (e: ArchiveEntry) =>
  canEditEntry(e, S.userId, S.master)
    ? `<button type="button" data-act="edit" title="Editar" aria-label="Editar ${esc(e.title)}"><span data-lucide="pencil"></span></button>
     <button type="button" data-act="del" class="del" title="Excluir" aria-label="Excluir ${esc(e.title)}"><span data-lucide="trash-2"></span></button>`
    : '';

function row(e: ArchiveEntry, index: number): string {
  const mark =
    e.kind === 'STORY'
      ? `<span class="ar-num">${index + 1}</span>`
      : e.imageData
        ? `<img class="ar-thumb" src="${esc(e.imageData)}" alt="">`
        : `<span class="ar-num">${esc(Array.from(e.title)[0]?.toUpperCase() ?? '?')}</span>`;
  return `<div class="hoi" data-id="${esc(e.id)}">
    <button type="button" class="hov" data-act="view">${mark}<span class="hot"><b>${esc(e.title)}</b><small class="aud">${e.kind === 'STORY' ? day(e.createdAt) : esc(e.authorName)}</small></span></button>
    ${tools(e)}</div>`;
}

function render(): void {
  const el = $('arList');
  el.hidden = tab === null;
  if (!tab) return;
  const kind = tab;
  if (error && !entries) {
    el.innerHTML = `<div class="cempty">${esc(error)} <button type="button" data-act="retry">Tentar de novo</button></div>`;
    return;
  }
  if (!entries) {
    el.innerHTML = '<div class="cempty">Abrindo…</div>';
    return;
  }
  const list = entries.filter((e) => e.kind === kind).sort(oldestFirst);
  if (kind !== 'STORY') list.reverse(); // capítulos na ordem em que foram escritos; o resto, do mais novo ao mais antigo
  el.className = kind === 'PHOTO' && list.length ? 'ar-grid' : '';
  el.innerHTML = !list.length
    ? `<div class="cempty">${EMPTY[kind][S.master ? 0 : 1]}</div>`
    : kind === 'PHOTO'
      ? list
          .map(
            (e) =>
              `<div class="hoi ar-photo" data-id="${esc(e.id)}"><button type="button" data-act="view" title="${esc(e.title)}"><img src="${esc(e.imageData ?? '')}" alt=""><b>${esc(e.title)}</b></button></div>`,
          )
          .join('')
      : list.map(row).join('');
  icons();
}

/** troca a aba visível; `null` volta para os documentos da mesa */
export function showArchiveTab(next: ArchiveKind | null): void {
  tab = next;
  render();
  if (next) void load();
}

/** alguém publicou, editou ou apagou algo */
export function onArchiveChanged(): void {
  if (tab && isPanelOpen('hoPanel')) void load();
  else entries = null;
}

function editEntry(e: ArchiveEntry): void {
  compose({ dest: e.kind, entry: e, saveEntry });
}

async function removeEntry(e: ArchiveEntry): Promise<void> {
  if (
    !(await askConfirm({
      title: 'Excluir publicação',
      message: `“${e.title}” some para todos da campanha.`,
      confirmText: 'Excluir',
      danger: true,
    }))
  )
    return;
  try {
    await call(url(e.id), 'DELETE');
    await load();
  } catch (err) {
    toast(esc((err as Error).message));
  }
}

function view(e: ArchiveEntry): void {
  const edit = canEditEntry(e, S.userId, S.master);
  const { box, close } = modal(
    `<h3>${esc(e.title)}</h3>
    <p class="dlg-msg">${esc(e.authorName)}, ${day(e.createdAt)}</p>
    ${e.imageData ? `<img class="ho-img" src="${esc(e.imageData)}" alt="${esc(e.title)}">` : ''}
    ${e.content ? `<div class="ho-text">${esc(e.content)}</div>` : ''}
    <div class="dlg-actions">${edit ? '<button type="button" data-del>Excluir</button><button type="button" data-edit>Editar</button>' : ''}<button type="button" data-x class="pri">Fechar</button></div>`,
    true,
  );
  box.querySelector('[data-x]')?.addEventListener('click', close);
  box.querySelector('[data-edit]')?.addEventListener('click', () => {
    close();
    editEntry(e);
  });
  box.querySelector('[data-del]')?.addEventListener('click', () => {
    close();
    void removeEntry(e);
  });
}

export function initArchive(): void {
  $('arList').addEventListener('click', (ev) => {
    const act = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'retry') {
      error = '';
      render();
      void load();
      return;
    }
    const e = entries?.find((x) => x.id === (ev.target as HTMLElement).closest<HTMLElement>('.hoi')?.dataset.id);
    if (!e || !act) return;
    if (act === 'view') view(e);
    else if (act === 'edit') editEntry(e);
    else if (act === 'del') void removeEntry(e);
  });
}
