// Barra de iniciativa e turnos: todos veem a ordem; só o Mestre edita.
import { $, esc, icons, toast } from '../dom';
import { askText } from '../ui/dialog';
import { S, send } from '../state';
import type { Token } from '../../shared/types';

const tokOf = (id: string): Token | undefined => S.tokens.find((t) => t.id === id);
let lastTurn: string | null = null;
/** o painel pode ser recolhido por quem não quer vê-lo agora (vale só para este navegador) */
let minimized = false;

export function renderInit(): void {
  const bar = $('initBar');
  const { list, turnId, round, started } = S.init;
  if (!list.length && !S.master) {
    bar.style.display = 'none';
    lastTurn = null;
    return;
  }
  bar.style.display = 'flex';
  bar.classList.toggle('min', minimized);
  if (minimized) {
    const cur = started && turnId ? tokOf(turnId) : undefined;
    bar.innerHTML = `<button type="button" id="initMinBtn" class="imin" title="Expandir a iniciativa" aria-expanded="false"><span data-lucide="swords"></span> ${list.length ? `Rodada <b>${round}</b>` : 'Iniciativa'}${cur ? ` · vez de <b>${esc(cur.name)}</b>` : ''} <span data-lucide="chevron-up"></span></button>`;
    icons();
    lastTurn = started ? turnId : null;
    return;
  }

  const chips = list
    .map((e) => {
      const t = tokOf(e.id);
      if (!t) return '';
      const mine = t.owner === S.me;
      const av = t.img
        ? `<span class="iav" style="background-image:url(${t.img});border-color:${esc(t.color)}"></span>`
        : `<span class="iav" style="background:${esc(t.color)}">${esc(t.name.slice(0, 2).toUpperCase())}</span>`;
      return `<button type="button" class="ichipx ${e.id === turnId && started ? 'turn' : ''} ${mine ? 'mine' : ''}" data-iid="${esc(e.id)}" title="${esc(t.name)} · iniciativa ${e.v}${S.master ? ' (clique para editar)' : ''}">${av}<span class="inm">${esc(t.name)}</span><b>${e.v}</b></button>`;
    })
    .join('');

  const gm = S.master
    ? `
    <span class="isep"></span>
    <button type="button" id="initNextBtn" class="pri" ${list.length ? '' : 'disabled'} title="Passar para o próximo da ordem"><span data-lucide="skip-forward"></span> ${started ? 'Próximo' : 'Começar'}</button>
    <button type="button" id="initRollBtn" title="Rolar 1d20 de iniciativa para todos que ainda não estão na ordem"><span data-lucide="dices"></span> Rolar todos</button>
    <button type="button" id="initClearBtn" ${list.length ? '' : 'disabled'} title="Encerrar o combate e limpar a ordem"><span data-lucide="x"></span> Encerrar</button>`
    : '';

  bar.innerHTML =
    `<button type="button" id="initMinBtn" class="imin" title="Minimizar a iniciativa" aria-label="Minimizar a iniciativa" aria-expanded="true"><span data-lucide="chevron-down"></span></button><span class="ilabel"><span data-lucide="swords"></span> ${list.length ? `Rodada <b>${round}</b>` : 'Iniciativa'}</span>` +
    (list.length
      ? `<div class="ilist">${chips}</div>`
      : '<span class="iempty">Sem combate. Use “Rolar todos” ou o menu do token (botão direito).</span>') +
    gm;
  icons();

  // aviso de turno: ao jogador dono do token da vez
  if (started && turnId && turnId !== lastTurn) {
    const t = tokOf(turnId);
    if (t && t.owner && t.owner === S.me) toast(`Sua vez: <b>${esc(t.name)}</b>`);
    bar.querySelector('.turn')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }
  lastTurn = started ? turnId : null;
}

export function initInitiative(): void {
  const bar = $('initBar');
  bar.addEventListener('click', async (e) => {
    const el = e.target as HTMLElement;
    if (el.closest('#initMinBtn')) {
      minimized = !minimized;
      renderInit();
      return;
    }
    if (!S.master) return;
    if (el.closest('#initNextBtn')) {
      send({ type: 'initNext' });
      return;
    }
    if (el.closest('#initClearBtn')) {
      send({ type: 'initClear' });
      return;
    }
    if (el.closest('#initRollBtn')) {
      const inList = new Set(S.init.list.map((x) => x.id));
      const pend = S.tokens.filter((t) => !inList.has(t.id) && !t.hidden);
      if (!pend.length) {
        toast('Todos os personagens visíveis já estão na ordem.');
        return;
      }
      pend.forEach((t) => send({ type: 'initAdd', id: t.id, v: 1 + Math.floor(Math.random() * 20) }));
      return;
    }
    const chip = el.closest<HTMLElement>('[data-iid]');
    if (chip) await editInit(chip.dataset.iid as string);
  });
  bar.addEventListener('contextmenu', (e) => {
    const chip = (e.target as HTMLElement).closest<HTMLElement>('[data-iid]');
    if (chip && S.master) {
      e.preventDefault();
      send({ type: 'initRemove', id: chip.dataset.iid as string });
    }
  });
}

/** pede o valor de iniciativa de um personagem (Mestre) */
export async function editInit(id: string): Promise<void> {
  const t = tokOf(id);
  if (!t || !S.master) return;
  const cur = S.init.list.find((x) => x.id === id);
  const v = await askText({
    title: `Iniciativa de ${t.name}`,
    label: 'Valor da iniciativa',
    value: cur ? String(cur.v) : '',
    placeholder: 'Ex.: 17',
    confirmText: 'Salvar',
    maxLength: 5,
  });
  if (v === null) return;
  const n = Number(v.replace(',', '.'));
  if (!Number.isFinite(n)) {
    toast('Digite um número.');
    return;
  }
  send({ type: 'initAdd', id, v: n });
}
