// Ficha de personagem genérica: atributos, perícias, inventário e anotações, com rolagem direta.
// O servidor só entrega a ficha ao Mestre e ao dono do peão (ver server/table/sheet.ts).
import type { Sheet } from '../../shared/types';
import { attrMod, fmtMod } from '../../shared/sheet';
import { $, esc, icons } from '../dom';
import { send } from '../state';

const DEFAULT_ATTRS = ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'];
const blank = (): Sheet => ({
  cls: '',
  level: 1,
  attrs: DEFAULT_ATTRS.map((name) => ({ name, value: 10 })),
  skills: [],
  items: [],
  notes: '',
});

let root: HTMLElement | null = null;
let curId = '';
let curName = '';
let dirty = false;

const close = () => {
  root?.remove();
  root = null;
  document.removeEventListener('keydown', onKey, true);
};
function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.stopPropagation();
    close();
  }
}

const num = (v: string, d = 0) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? n : d;
};

function readSheet(box: HTMLElement): Sheet {
  const rows = (sel: string) => [...box.querySelectorAll<HTMLElement>(sel)];
  const v = (el: HTMLElement, k: string) => el.querySelector<HTMLInputElement>(`[data-f="${k}"]`)?.value ?? '';
  return {
    cls: $<HTMLInputElement>('shCls').value,
    level: num($<HTMLInputElement>('shLvl').value, 1),
    attrs: rows('.sh-attr').map((el) => ({ name: v(el, 'n'), value: num(v(el, 'v'), 10) })),
    skills: rows('.sh-skill').map((el) => ({ name: v(el, 'n'), bonus: num(v(el, 'v')) })),
    items: rows('.sh-item').map((el) => ({ name: v(el, 'n'), qty: num(v(el, 'q'), 1), note: v(el, 'o') })),
    notes: $<HTMLTextAreaElement>('shNotes').value,
  };
}

const attrRow = (a: { name: string; value: number }) => `
  <div class="sh-attr"><input data-f="n" value="${esc(a.name)}" maxlength="16" aria-label="Nome do atributo">
    <input data-f="v" type="number" value="${a.value}" aria-label="Valor"><b class="mod">${fmtMod(attrMod(a.value))}</b>
    <button type="button" class="sh-roll" data-roll="attr" title="Rolar d20 + modificador"><span data-lucide="dices"></span></button>
    <button type="button" class="sh-x" data-del title="Remover"><span data-lucide="x"></span></button></div>`;
const skillRow = (s: { name: string; bonus: number }) => `
  <div class="sh-skill"><input data-f="n" value="${esc(s.name)}" maxlength="30" placeholder="Perícia" aria-label="Perícia">
    <input data-f="v" type="number" value="${s.bonus}" aria-label="Bônus">
    <button type="button" class="sh-roll" data-roll="skill" title="Rolar d20 + bônus"><span data-lucide="dices"></span></button>
    <button type="button" class="sh-x" data-del title="Remover"><span data-lucide="x"></span></button></div>`;
const itemRow = (i: { name: string; qty: number; note: string }) => `
  <div class="sh-item"><input data-f="n" value="${esc(i.name)}" maxlength="40" placeholder="Item" aria-label="Item">
    <input data-f="q" type="number" min="0" value="${i.qty}" aria-label="Quantidade">
    <input data-f="o" value="${esc(i.note)}" maxlength="120" placeholder="Observação" aria-label="Observação">
    <button type="button" class="sh-x" data-del title="Remover"><span data-lucide="x"></span></button></div>`;

function build(sheet: Sheet): void {
  close();
  root = document.createElement('div');
  root.className = 'dlg-back sheet-back';
  root.innerHTML = `
  <div class="dlg sheet" role="dialog" aria-modal="true" aria-label="Ficha de ${esc(curName)}">
    <header class="sh-head">
      <div><small>Ficha de personagem</small><h3>${esc(curName)}</h3></div>
      <div class="sh-meta"><label>Classe / Origem<input id="shCls" maxlength="40" value="${esc(sheet.cls)}"></label>
        <label>Nível<input id="shLvl" type="number" min="0" max="99" value="${sheet.level}"></label></div>
    </header>
    <div class="sh-body">
      <section><h4>Atributos <button type="button" class="sh-add" data-add="attr"><span data-lucide="plus"></span>Adicionar</button></h4>
        <div id="shAttrs" class="sh-grid">${sheet.attrs.map(attrRow).join('')}</div></section>
      <section><h4>Perícias <button type="button" class="sh-add" data-add="skill"><span data-lucide="plus"></span>Adicionar</button></h4>
        <div id="shSkills" class="sh-list">${sheet.skills.map(skillRow).join('')}</div></section>
      <section><h4>Inventário <button type="button" class="sh-add" data-add="item"><span data-lucide="plus"></span>Adicionar</button></h4>
        <div id="shItems" class="sh-list">${sheet.items.map(itemRow).join('')}</div></section>
      <section><h4>Anotações</h4><textarea id="shNotes" rows="4" maxlength="2000" placeholder="História, aliados, segredos…">${esc(sheet.notes)}</textarea></section>
    </div>
    <footer class="dlg-actions"><span class="sh-state" id="shState"></span>
      <button type="button" data-close>Fechar</button><button type="button" class="pri" data-save>Salvar ficha</button></footer>
  </div>`;
  document.body.appendChild(root);
  const box = root.querySelector<HTMLElement>('.sheet')!;
  const state = $('shState');
  dirty = false;
  const touch = () => {
    dirty = true;
    state.textContent = 'Alterações não salvas';
  };

  const refreshMods = () =>
    box.querySelectorAll<HTMLElement>('.sh-attr').forEach((el) => {
      el.querySelector('.mod')!.textContent = fmtMod(
        attrMod(num(el.querySelector<HTMLInputElement>('[data-f="v"]')!.value, 10)),
      );
    });
  box.addEventListener('input', (e) => {
    if ((e.target as HTMLElement).closest('input,textarea')) {
      touch();
      refreshMods();
    }
  });

  box.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    const add = el.closest<HTMLElement>('[data-add]');
    if (add) {
      const k = add.dataset.add;
      const [host, html] =
        k === 'attr'
          ? ['shAttrs', attrRow({ name: '', value: 10 })]
          : k === 'skill'
            ? ['shSkills', skillRow({ name: '', bonus: 0 })]
            : ['shItems', itemRow({ name: '', qty: 1, note: '' })];
      $(host).insertAdjacentHTML('beforeend', html);
      icons();
      touch();
      $(host).lastElementChild?.querySelector('input')?.focus();
      return;
    }
    if (el.closest('[data-del]')) {
      el.closest('.sh-attr,.sh-skill,.sh-item')?.remove();
      touch();
      return;
    }
    const rb = el.closest<HTMLElement>('[data-roll]');
    if (rb) {
      const row = rb.closest<HTMLElement>('.sh-attr,.sh-skill')!;
      const label = row.querySelector<HTMLInputElement>('[data-f="n"]')!.value.trim() || 'Teste';
      const raw = num(row.querySelector<HTMLInputElement>('[data-f="v"]')!.value, rb.dataset.roll === 'attr' ? 10 : 0);
      const mod = rb.dataset.roll === 'attr' ? attrMod(raw) : raw;
      send({
        type: 'roll',
        expr: mod ? `1d20${mod > 0 ? '+' : '-'}${Math.abs(mod)}` : '1d20',
        name: `${curName} (${label})`,
      });
      return;
    }
    if (el.closest('[data-close]')) {
      close();
      return;
    }
    if (el.closest('[data-save]')) {
      send({ type: 'sheetSave', id: curId, sheet: readSheet(box) });
      dirty = false;
      state.textContent = 'Salvando…';
    }
  });
  root.addEventListener('mousedown', (e) => {
    if (e.target === root && !dirty) close();
  });
  document.addEventListener('keydown', onKey, true);
  requestAnimationFrame(() => root?.classList.add('in'));
  icons();
}

/** pede a ficha ao servidor; a resposta (`sheet`) abre o editor */
export function openSheet(id: string, name: string): void {
  curId = id;
  curName = name;
  send({ type: 'sheetGet', id });
}

/** resposta do servidor: abre o editor (ficha em branco se ainda não existir) ou confirma o salvamento */
export function onSheet(id: string, sheet: Sheet | null, name: string): void {
  if (root && id === curId) {
    if (dirty) return; // não sobrescreve o que a pessoa está digitando
    const st = document.getElementById('shState');
    if (st) st.textContent = 'Ficha salva';
    return;
  }
  if (id !== curId) return; // resposta de outra ficha
  curName = name;
  build(sheet || blank());
}
