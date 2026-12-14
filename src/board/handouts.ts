// Documentos da mesa (handouts): texto ou imagem que o Mestre revela a todos ou a jogadores escolhidos.
import type { Handout } from '../shared/types';
import { $, esc, icons, toast } from './dom';
import { askConfirm } from './dialog';
import { getPlayers } from './chat';
import { closeSidePanels } from './panels';
import { S, send } from './state';

let list: Handout[] = [];
let known: Set<string> | null = null;      // ids já vistos (para avisar de documentos novos)
let unseen = new Set<string>();

const isOpen = () => $('hoPanel').classList.contains('open');

function audience(h: Handout): string {
  if (h.to === 'all') return 'Todos';
  if (!h.to.length) return 'Rascunho';
  return h.to.length === 1 ? '1 jogador' : `${h.to.length} jogadores`;
}

function render(): void {
  const el = $('hoList');
  el.innerHTML = list.length ? list.map(h => `
    <div class="hoi ${unseen.has(h.id) ? 'new' : ''}" data-id="${esc(h.id)}">
      <button type="button" class="hov" data-act="view" title="Abrir">
        <span data-lucide="${h.kind === 'image' ? 'image' : 'file-text'}"></span>
        <span class="hot"><b>${esc(h.title)}</b>${S.master ? `<small class="aud ${h.to === 'all' ? 'all' : h.to.length ? '' : 'draft'}">${audience(h)}</small>` : (unseen.has(h.id) ? '<small class="aud all">Novo</small>' : '')}</span>
      </button>
      ${S.master ? `<button type="button" data-act="edit" title="Editar / compartilhar"><span data-lucide="pencil"></span></button>
      <button type="button" data-act="del" class="del" title="Excluir"><span data-lucide="trash-2"></span></button>` : ''}
    </div>`).join('')
    : `<div class="cempty">${S.master ? 'Nenhum documento. Crie um para revelar pistas, cartas e mapas.' : 'O Mestre ainda não compartilhou documentos.'}</div>`;
  const b = $('hoBadge');
  b.hidden = unseen.size === 0 || S.master;
  b.textContent = String(unseen.size);
  icons();
}

export function setHandouts(next: Handout[]): void {
  const ids = new Set(next.map(h => h.id));
  if (known && !S.master) {
    for (const h of next) if (!known.has(h.id)) { unseen.add(h.id); toast(`Novo documento: <b>${esc(h.title)}</b>`); }
  }
  known = ids;
  unseen = new Set([...unseen].filter(id => ids.has(id)));
  list = next;
  render();
}

// ---------- janelas ----------
function modal(html: string, wide = false): { box: HTMLElement; close: () => void } {
  const back = document.createElement('div');
  back.className = 'dlg-back';
  back.innerHTML = `<div class="dlg ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  const box = back.firstElementChild as HTMLElement;
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const close = () => { document.removeEventListener('keydown', onKey, true); back.classList.remove('in'); setTimeout(() => back.remove(), 140); };
  document.addEventListener('keydown', onKey, true);
  back.addEventListener('mousedown', e => { if (e.target === back) close(); });
  document.body.appendChild(back);
  icons();
  requestAnimationFrame(() => back.classList.add('in'));
  return { box, close };
}

function view(h: Handout): void {
  unseen.delete(h.id); render();
  const body = h.kind === 'image'
    ? `<img class="ho-img" src="${h.body}" alt="${esc(h.title)}">`
    : `<div class="ho-text">${esc(h.body)}</div>`;
  const { box, close } = modal(`<h3>${esc(h.title)}</h3>${body}<div class="dlg-actions"><button type="button" data-x class="pri">Fechar</button></div>`, true);
  box.querySelector('[data-x]')?.addEventListener('click', close);
}

/** reduz a imagem para caber no limite do servidor (~900 KB em base64) */
async function fileToDataUrl(file: File): Promise<string> {
  const src = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); });
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  let max = 1400, q = 0.85;
  for (let n = 0; n < 6; n++) {
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL('image/jpeg', q);
    if (out.length < 850_000) return out;
    max *= 0.78; q = Math.max(0.6, q - 0.05);
  }
  throw new Error('Imagem grande demais.');
}

function edit(h?: Handout): void {
  const online = getPlayers().filter(p => p.role === 'PLAYER');
  const chosen = new Set(h && Array.isArray(h.to) ? h.to : []);
  const mode0 = !h ? 'all' : h.to === 'all' ? 'all' : h.to.length ? 'some' : 'draft';
  let kind: 'text' | 'image' = h?.kind ?? 'text';
  let imageData = h?.kind === 'image' ? h.body : '';

  const { box, close } = modal(`
    <h3>${h ? 'Editar documento' : 'Novo documento'}</h3>
    <label class="dlg-field"><span>Título</span><input id="hoTitle" type="text" maxlength="60" value="${esc(h?.title ?? '')}" placeholder="Ex.: Carta do barão"></label>
    <div class="ho-seg" role="radiogroup" aria-label="Tipo"><button type="button" data-k="text">Texto</button><button type="button" data-k="image">Imagem</button></div>
    <label class="dlg-field" id="hoTextWrap"><span>Conteúdo</span><textarea id="hoBody" rows="7" maxlength="8000" placeholder="Escreva o texto que os jogadores vão ler…">${h?.kind === 'text' ? esc(h.body) : ''}</textarea></label>
    <div class="dlg-field" id="hoImgWrap"><span>Imagem</span><input id="hoFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><img id="hoPrev" class="ho-prev" alt="" ${imageData ? `src="${imageData}"` : 'hidden'}></div>
    <div class="dlg-field"><span>Quem pode ver</span>
      <div class="ho-aud">
        <label><input type="radio" name="hoAud" value="all"> Todos os jogadores</label>
        <label><input type="radio" name="hoAud" value="some"> Jogadores escolhidos</label>
        <div id="hoPick" class="ho-pick">${online.length ? online.map(p => `<label><input type="checkbox" value="${esc(p.id)}" ${chosen.has(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('') : '<small>Nenhum jogador conectado agora. Quem estiver online aparece aqui.</small>'}</div>
        <label><input type="radio" name="hoAud" value="draft"> Rascunho (só eu vejo)</label>
      </div>
    </div>
    <small class="dlg-err" id="hoErr" hidden></small>
    <div class="dlg-actions"><button type="button" data-cancel>Cancelar</button><button type="button" data-ok class="pri">${h ? 'Salvar' : 'Criar'}</button></div>`, true);

  const q = <T extends HTMLElement>(s: string) => box.querySelector(s) as T;
  const err = (t: string) => { const e = q('#hoErr'); e.textContent = t; e.hidden = false; };
  const sync = () => {
    box.querySelectorAll<HTMLElement>('[data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === kind));
    q('#hoTextWrap').style.display = kind === 'text' ? '' : 'none';
    q('#hoImgWrap').style.display = kind === 'image' ? '' : 'none';
    const mode = (box.querySelector<HTMLInputElement>('input[name=hoAud]:checked'))?.value;
    q('#hoPick').style.display = mode === 'some' ? '' : 'none';
  };
  box.querySelectorAll<HTMLInputElement>('input[name=hoAud]').forEach(r => { r.checked = r.value === mode0; r.onchange = sync; });
  box.querySelectorAll<HTMLElement>('[data-k]').forEach(b => b.onclick = () => { kind = b.dataset.k as 'text' | 'image'; sync(); });
  q<HTMLInputElement>('#hoFile').onchange = async e => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try { imageData = await fileToDataUrl(f); const p = q<HTMLImageElement>('#hoPrev'); p.src = imageData; p.hidden = false; q('#hoErr').hidden = true; }
    catch { err('Não consegui usar essa imagem. Tente uma menor.'); }
  };
  q('[data-cancel]').onclick = close;
  q('[data-ok]').onclick = () => {
    const title = q<HTMLInputElement>('#hoTitle').value.trim();
    if (!title) return err('Dê um título ao documento.');
    const body = kind === 'image' ? imageData : q<HTMLTextAreaElement>('#hoBody').value;
    if (!body.trim()) return err(kind === 'image' ? 'Escolha uma imagem.' : 'Escreva o conteúdo.');
    const mode = box.querySelector<HTMLInputElement>('input[name=hoAud]:checked')?.value;
    const to: 'all' | string[] = mode === 'all' ? 'all' : mode === 'some' ? [...box.querySelectorAll<HTMLInputElement>('#hoPick input:checked')].map(i => i.value) : [];
    send({ type: 'handoutSave', id: h?.id, title, kind, body, to });
    close();
  };
  sync();
  setTimeout(() => q<HTMLInputElement>('#hoTitle').focus(), 60);
}

export function initHandouts(): void {
  $('hoBtn').onclick = () => {
    const open = !isOpen();
    closeSidePanels();
    if (open) { $('hoPanel').classList.add('open'); render(); }
  };
  $('hoX').onclick = () => $('hoPanel').classList.remove('open');
  $('hoNew').onclick = () => edit();
  $('hoList').addEventListener('click', async e => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('.hoi');
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    const h = list.find(x => x.id === row?.dataset.id);
    if (!h || !act) return;
    if (act === 'view') view(h);
    else if (act === 'edit') edit(h);
    else if (act === 'del' && await askConfirm({ title: 'Excluir documento', message: `“${h.title}” some para todos os jogadores.`, confirmText: 'Excluir', danger: true })) send({ type: 'handoutDelete', id: h.id });
  });
  render();
}
