// Diálogos próprios do tabuleiro (substituem prompt/confirm/alert do navegador), no mesmo visual do app.
import { esc, icons } from '../dom';

interface Base {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}
interface TextOpts extends Base {
  label?: string;
  value?: string;
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
}

let closeCurrent: ((v: unknown) => void) | null = null;

function open<T>(
  build: (root: HTMLElement) => { focus: HTMLElement | null; read: () => T },
  cancelValue: T,
): Promise<T> {
  closeCurrent?.(cancelValue); // só um diálogo por vez
  return new Promise<T>((resolve) => {
    const back = document.createElement('div');
    back.className = 'dlg-back';
    back.innerHTML = '<div class="dlg" role="dialog" aria-modal="true"></div>';
    const box = back.firstElementChild as HTMLElement;
    const { focus, read } = build(box);
    const prevFocus = document.activeElement as HTMLElement | null;

    const finish = (v: T) => {
      if (closeCurrent !== done) return;
      closeCurrent = null;
      document.removeEventListener('keydown', onKey, true);
      back.classList.add('out');
      setTimeout(() => back.remove(), 140);
      prevFocus?.focus?.();
      resolve(v);
    };
    const done = (v: unknown) => finish(v as T);
    closeCurrent = done;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish(cancelValue);
      } else if (e.key === 'Enter' && !(e.target as HTMLElement)?.closest?.('button')) {
        e.preventDefault();
        e.stopPropagation();
        box.querySelector<HTMLButtonElement>('[data-ok]')?.click();
      }
    };
    document.addEventListener('keydown', onKey, true);
    back.addEventListener('mousedown', (e) => {
      if (e.target === back) finish(cancelValue);
    });
    box.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-ok],[data-cancel]');
      if (!t) return;
      if (t.hasAttribute('data-cancel')) finish(cancelValue);
      else {
        const v = read();
        if (v !== undefined) finish(v);
      }
    });
    document.body.appendChild(back);
    icons();
    requestAnimationFrame(() => {
      back.classList.add('in');
      focus?.focus();
      (focus as HTMLInputElement | null)?.select?.();
    });
  });
}

const head = (o: Base) => `<h3>${esc(o.title)}</h3>${o.message ? `<p class="dlg-msg">${esc(o.message)}</p>` : ''}`;
const actions = (o: Base, withCancel = true) =>
  `<div class="dlg-actions">${withCancel ? `<button type="button" data-cancel>${esc(o.cancelText || 'Cancelar')}</button>` : ''}` +
  `<button type="button" data-ok class="${o.danger ? 'dng' : 'pri'}">${esc(o.confirmText || 'OK')}</button></div>`;

/** pede um texto; devolve `null` se cancelado */
export function askText(o: TextOpts): Promise<string | null> {
  return open<string | null>((box) => {
    box.innerHTML =
      `${head(o)}<label class="dlg-field">${o.label ? `<span>${esc(o.label)}</span>` : ''}` +
      `<input type="text" maxlength="${o.maxLength ?? 60}" placeholder="${esc(o.placeholder || '')}" value="${esc(o.value || '')}" autocomplete="off"></label>` +
      `<small class="dlg-err" hidden></small>${actions(o)}`;
    const input = box.querySelector('input') as HTMLInputElement;
    const err = box.querySelector('.dlg-err') as HTMLElement;
    return {
      focus: input,
      read: () => {
        const v = input.value.trim();
        if (o.required !== false && !v) {
          err.textContent = 'Digite um nome.';
          err.hidden = false;
          input.focus();
          return undefined as unknown as string;
        }
        return v;
      },
    };
  }, null);
}

/** pede confirmação; devolve `true` só se confirmado */
export function askConfirm(o: Base): Promise<boolean> {
  return open<boolean>((box) => {
    box.innerHTML = `${head(o)}${actions(o)}`;
    return { focus: box.querySelector('[data-ok]') as HTMLElement, read: () => true };
  }, false);
}

/** aviso com um único botão */
export function notice(o: Omit<Base, 'cancelText'>): Promise<void> {
  return open<boolean>((box) => {
    box.innerHTML = `${head({ ...o, confirmText: o.confirmText || 'Entendi' })}${actions({ ...o, confirmText: o.confirmText || 'Entendi' }, false)}`;
    return { focus: box.querySelector('[data-ok]') as HTMLElement, read: () => true };
  }, false).then(() => undefined);
}

export interface PortalForm {
  name: string;
  to: string;
  tc: number;
  tr: number;
}
/** cria ou edita um portal; devolve os dados, 'del' para remover ou `null` se cancelado */
export function askPortal(o: {
  scenes: { id: string; name: string }[];
  value?: PortalForm & { cell: string };
  cell: string;
  isNew: boolean;
}): Promise<PortalForm | 'del' | null> {
  return open<PortalForm | 'del' | null>((box) => {
    const v = o.value;
    box.innerHTML =
      `<h3>${o.isNew ? 'Novo portal' : 'Editar portal'} em ${esc(o.cell)}</h3>` +
      `<p class="dlg-msg">Quando um peão parar nesta casa, você poderá levá-lo ao outro cenário.</p>` +
      `<label class="dlg-field"><span>Nome</span><input data-f="name" type="text" maxlength="60" value="${esc(v?.name || '')}" placeholder="Ex.: Porta da taverna" autocomplete="off"></label>` +
      `<label class="dlg-field"><span>Cenário de destino</span><select data-f="to">${o.scenes.map((s) => `<option value="${esc(s.id)}" ${v?.to === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` +
      `<label class="dlg-field"><span>Casa de chegada (ex.: B3)</span><input data-f="cell" type="text" maxlength="5" value="${esc(v ? v.cell : 'A1')}" autocomplete="off"></label>` +
      `<small class="dlg-err" hidden></small>` +
      `<div class="dlg-actions">${o.isNew ? '' : '<button type="button" data-ok data-del class="dng">Remover</button>'}<button type="button" data-cancel>Cancelar</button><button type="button" data-ok class="pri">Salvar</button></div>`;
    let del = false;
    box.addEventListener('click', (e) => {
      del = !!(e.target as HTMLElement).closest('[data-del]');
    });
    const f = (k: string) => box.querySelector<HTMLInputElement>(`[data-f="${k}"]`)!;
    const err = box.querySelector('.dlg-err') as HTMLElement;
    return {
      focus: f('name'),
      read: () => {
        if (del) return 'del';
        const m = /^([A-Za-z]{1,2})\s*(\d{1,2})$/.exec(f('cell').value.trim());
        if (!m) {
          err.textContent = 'Casa de chegada inválida. Use o formato B3.';
          err.hidden = false;
          return undefined as unknown as PortalForm;
        }
        const letters = m[1].toUpperCase();
        let c = 0;
        for (const ch of letters) c = c * 26 + (ch.charCodeAt(0) - 64);
        return {
          name: f('name').value.trim(),
          to: (box.querySelector('[data-f="to"]') as HTMLSelectElement).value,
          tc: c - 1,
          tr: Number(m[2]) - 1,
        };
      },
    };
  }, null);
}

/** pergunta com várias respostas; devolve o `value` escolhido ou `null` */
export function askChoice(o: {
  title: string;
  message?: string;
  choices: { label: string; value: string; primary?: boolean }[];
  cancelText?: string;
}): Promise<string | null> {
  return open<string | null>((box) => {
    box.innerHTML = `${head(o)}<div class="dlg-actions dlg-stack">${o.choices.map((c, i) => `<button type="button" data-ok data-v="${i}" class="${c.primary ? 'pri' : ''}">${esc(c.label)}</button>`).join('')}<button type="button" data-cancel>${esc(o.cancelText || 'Agora não')}</button></div>`;
    let last = 0;
    box.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-v]');
      if (b) last = Number(b.dataset.v);
    });
    return { focus: box.querySelector('[data-v]') as HTMLElement, read: () => o.choices[last].value };
  }, null);
}
