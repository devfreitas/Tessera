// Macros de rolagem: atalhos pessoais (ex.: "Ataque de espada" = 1d20+5) guardados na campanha.
// Clique rola; − e + ajustam o bônus fixo (o bônus sobe com o nível, a arma mágica…); o lápis edita tudo.
import { MACRO_LIMITS, bumpExpr, isValidExpr } from '../../shared/macro';
import type { Macro } from '../../shared/types';
import { $, esc, icons } from '../dom';
import { send } from '../state';

let list: Macro[] = [];
let rollFn: (expr: string, label?: string) => void = () => {};
let draftExpr: () => string = () => '';

const persist = () => {
  send({ type: 'macrosSave', macros: list });
  render();
};

function render(): void {
  const el = $('macList');
  el.innerHTML = list.length
    ? list
        .map(
          (m) => `
    <div class="mac" data-id="${esc(m.id)}">
      <button type="button" class="mac-go" data-act="roll" title="Rolar ${esc(m.expr)}"><b>${esc(m.name)}</b><code>${esc(m.expr)}</code></button>
      <span class="mac-adj"><button type="button" data-act="dec" title="Diminuir o bônus em 1">−</button><button type="button" data-act="inc" title="Aumentar o bônus em 1">+</button></span>
      <button type="button" class="mac-ed" data-act="edit" title="Editar macro"><span data-lucide="pencil"></span></button>
    </div>`,
        )
        .join('')
    : '<p class="mac-empty">Salve rolagens que você repete, como ataques e testes. Use + para criar.</p>';
  icons();
}

/** lista recebida do servidor (ao conectar ou depois de salvar em outra aba) */
export function setMacros(m: Macro[]): void {
  list = m;
  if (document.getElementById('macList')) render();
}

function editor(existing: Macro | null): void {
  const back = document.createElement('div');
  back.className = 'dlg-back';
  back.innerHTML = `
  <div class="dlg" role="dialog" aria-modal="true" aria-label="${existing ? 'Editar' : 'Nova'} macro">
    <h3>${existing ? 'Editar macro' : 'Nova macro'}</h3>
    <label class="dlg-field"><span>Nome</span><input id="mcName" maxlength="${MACRO_LIMITS.name}" value="${esc(existing?.name ?? '')}" placeholder="Ataque de espada"></label>
    <label class="dlg-field"><span>Fórmula</span>
      <div class="mc-row"><input id="mcExpr" maxlength="${MACRO_LIMITS.expr}" value="${esc(existing?.expr ?? draftExpr() ?? '')}" placeholder="1d20+5" spellcheck="false">
        <span class="mc-step" title="Ajustar o bônus fixo"><button type="button" data-d="-1">−</button><button type="button" data-d="1">+</button></span></div></label>
    <p class="dlg-err" id="mcMsg" aria-live="polite"></p>
    <div class="dlg-actions">${existing ? '<button type="button" class="dng" data-del style="margin-right:auto">Excluir</button>' : ''}<button type="button" data-cancel>Cancelar</button><button type="button" class="pri" data-ok>Salvar</button></div>
  </div>`;
  document.body.appendChild(back);
  const name = back.querySelector<HTMLInputElement>('#mcName')!,
    expr = back.querySelector<HTMLInputElement>('#mcExpr')!,
    msg = back.querySelector<HTMLElement>('#mcMsg')!;
  const check = () => {
    const ok = isValidExpr(expr.value);
    msg.textContent = expr.value && !ok ? 'Fórmula inválida. Exemplos: 1d20+5, 2d6+3, 2d20kh1.' : '';
    return ok;
  };
  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    back.classList.add('out');
    setTimeout(() => back.remove(), 140);
  };
  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) {
      e.preventDefault();
      e.stopPropagation();
      save();
    }
  }
  const save = () => {
    const n = name.value.trim(),
      x = expr.value.replace(/\s+/g, '');
    if (!n) {
      msg.textContent = 'Dê um nome à macro.';
      name.focus();
      return;
    }
    if (!isValidExpr(x)) {
      check();
      expr.focus();
      return;
    }
    if (existing) list = list.map((m) => (m.id === existing.id ? { ...m, name: n, expr: x } : m));
    else if (list.length >= MACRO_LIMITS.count) {
      msg.textContent = `Limite de ${MACRO_LIMITS.count} macros.`;
      return;
    } else list = [...list, { id: crypto.randomUUID(), name: n, expr: x }];
    persist();
    close();
  };
  expr.addEventListener('input', check);
  back.addEventListener('mousedown', (e) => {
    if (e.target === back) close();
  });
  back.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const step = t.closest<HTMLElement>('[data-d]');
    if (step) {
      expr.value = bumpExpr(expr.value, Number(step.dataset.d));
      check();
      return;
    }
    if (t.closest('[data-ok]')) save();
    else if (t.closest('[data-cancel]')) close();
    else if (t.closest('[data-del]') && existing) {
      list = list.filter((m) => m.id !== existing.id);
      persist();
      close();
    }
  });
  document.addEventListener('keydown', onKey, true);
  requestAnimationFrame(() => {
    back.classList.add('in');
    (existing ? expr : name).focus();
  });
}

/** `roll` dispara a rolagem (respeita "Secreta"); `current` devolve a fórmula montada no painel, usada como ponto de partida */
export function initMacros(roll: (expr: string, label?: string) => void, current: () => string): void {
  rollFn = roll;
  draftExpr = current;
  $('macNew').onclick = () => editor(null);
  $('macList').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    const m = list.find((x) => x.id === b?.closest<HTMLElement>('.mac')?.dataset.id);
    if (!b || !m) return;
    if (b.dataset.act === 'roll') rollFn(m.expr, m.name);
    else if (b.dataset.act === 'edit') editor(m);
    else {
      const next = bumpExpr(m.expr, b.dataset.act === 'inc' ? 1 : -1);
      if (next !== m.expr) {
        m.expr = next;
        persist();
      }
    }
  });
  render();
}
