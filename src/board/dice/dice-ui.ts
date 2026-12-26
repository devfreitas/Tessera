import { ArrowRight, Eye, Lock } from 'lucide';
import { iconSvg } from '../../utils/iconSvg';
import type { RollEntry } from '../../shared/types';
import { $, esc, ls, toast } from '../dom';
import { dieIcon } from './diceIcons';
import { initMacros } from './macros';
import { closePanel, togglePanel } from '../ui/panels';
import { DICE, S, pname, send } from '../state';

const fmtCountdown = (at: number): string => {
  const s = Math.max(0, Math.ceil((at - Date.now()) / 1000));
  return s > 0 ? `Revela em ${s} s` : 'Revelando…';
};

/** controles do Mestre numa rolagem ainda secreta: revelar agora, agendar ou cancelar */
function revealControls(r: RollEntry): string {
  if (!S.master || !r.secret) return '';
  if (r.revealAt)
    return `<div class="rv"><span class="rv-cd" data-at="${r.revealAt}">${fmtCountdown(r.revealAt)}</span><button class="rv-btn" data-rv="cancel">Cancelar</button></div>`;
  return (
    `<div class="rv"><button class="rv-btn" data-rv="open" title="Mostrar o resultado aos jogadores">${iconSvg(Eye)} Revelar</button>` +
    `<span class="rv-menu"><button data-rv-delay="0">Agora</button><button data-rv-delay="5">5 s</button><button data-rv-delay="15">15 s</button><button data-rv-delay="30">30 s</button><button data-rv-delay="60">1 min</button></span></div>`
  );
}

function rollEl(r: RollEntry): HTMLDivElement {
  const d = document.createElement('div');
  d.className = 'rl' + (r.secret ? ' secret' : '');
  d.dataset.id = r.id;
  const tag = r.revealed ? ' <span class="rv-tag">revelada</span>' : '';
  d.innerHTML = `<b class="tot">${r.total}</b><div class="rb"><b>${r.secret ? iconSvg(Lock) + ' ' : ''}${esc(r.who)}</b>${tag} · ${r.label ? `<i class="rlbl">${esc(r.label)}</i> · ` : ''}${esc(r.expr)}<small>${esc(r.detail)}</small>${revealControls(r)}</div>`;
  return d;
}

/** acrescenta uma rolagem ao histórico (e, se `announce`, avisa na tela) */
export function logRoll(r: RollEntry, announce: boolean): void {
  const log = $('dlog');
  log.prepend(rollEl(r));
  while (log.children.length > 40) log.lastElementChild?.remove();
  if (announce)
    toast(
      `<b>${esc(r.who)}</b> ${r.label ? esc(r.label) + ' · ' : ''}${esc(r.expr)} ${iconSvg(ArrowRight)} <span class="tot">${r.total}</span><br><small>${esc(r.detail)}</small>`,
    );
}

/** atualiza no histórico uma rolagem já listada (revelação agendada, cancelada ou concluída) */
export function updateRoll(r: RollEntry): void {
  const old = $('dlog').querySelector(`.rl[data-id="${CSS.escape(r.id)}"]`);
  if (old) old.replaceWith(rollEl(r));
  else logRoll(r, false);
}

export function initDiceUi(): void {
  $('diceBtn').onclick = () => {
    togglePanel('dice');
  };
  $('diceX').onclick = () => closePanel('dice');

  // animação e som: preferências guardadas no navegador
  (['danim', 'dsnd'] as const).forEach((id) => {
    const v = ls.get(id),
      el = $<HTMLInputElement>(id);
    if (v !== null) el.checked = v === '1';
    el.onchange = () => ls.set(id, el.checked ? '1' : '0');
  });

  // controles de revelação (delegação: o histórico é redesenhado a cada rolagem)
  $('dlog').addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-rv], [data-rv-delay]');
    const row = el?.closest<HTMLElement>('.rl');
    if (!el || !row?.dataset.id) return;
    if (el.dataset.rv === 'open') row.classList.toggle('rv-open');
    else if (el.dataset.rv === 'cancel') send({ type: 'cancelReveal', id: row.dataset.id });
    else if (el.dataset.rvDelay !== undefined)
      send({ type: 'revealRoll', id: row.dataset.id, delay: Number(el.dataset.rvDelay) });
  });
  setInterval(
    () =>
      document.querySelectorAll<HTMLElement>('.rv-cd[data-at]').forEach((c) => {
        c.textContent = fmtCountdown(Number(c.dataset.at));
      }),
    500,
  );

  const roll = (expr: string, label?: string) =>
    send({
      type: 'roll',
      expr,
      name: pname(),
      secret: $<HTMLInputElement>('dsec').checked,
      ...(label ? { label } : {}),
    });

  // seleção de dados ("pool"): { 6: 2, 20: 1 } = 2d6+1d20
  const pool: Record<number, number> = {};
  const mod = () => parseInt($<HTMLInputElement>('dmod').value) || 0;
  const modStr = () => {
    const m = mod();
    return m ? (m > 0 ? '+' + m : String(m)) : '';
  };
  const poolExpr = () =>
    DICE.filter((n) => pool[n])
      .map((n) => pool[n] + 'd' + n)
      .join('+') + modStr();

  function renderPool(): void {
    const keys = DICE.filter((n) => pool[n]);
    $('dpool').innerHTML = keys.length
      ? keys
          .map((n) => `<span class="pc">${pool[n]}d${n}<button data-rm="${n}" title="Tirar um">×</button></span>`)
          .join('<span style="opacity:.4">+</span>') +
        (mod() ? `<span style="opacity:.8;font-weight:600">${modStr()}</span>` : '')
      : '<span class="ph">Toque nos dados para montar a rolagem</span>';
    $('dpool')
      .querySelectorAll<HTMLElement>('[data-rm]')
      .forEach(
        (b) =>
          (b.onclick = () => {
            const n = +(b.dataset.rm as string);
            if (--pool[n] <= 0) delete pool[n];
            renderPool();
          }),
      );
    DICE.forEach((n) => {
      const b = $('dq').querySelector<HTMLElement>(`[data-d="${n}"]`)!;
      b.classList.toggle('has', !!pool[n]);
      b.querySelector('.cnt')!.textContent = pool[n] ? String(pool[n]) : '';
    });
    $<HTMLButtonElement>('droll').disabled = !keys.length;
    $('dgoTxt').textContent = keys.length ? poolExpr() : '';
  }

  DICE.forEach((n) => {
    const b = document.createElement('button');
    b.dataset.d = String(n);
    b.title = 'Adicionar d' + n + ' (clique direito: tirar)';
    b.innerHTML = `${dieIcon(n)}d${n}<span class="cnt"></span>`;
    b.onclick = () => {
      if ((pool[n] || 0) < 20) pool[n] = (pool[n] || 0) + 1;
      renderPool();
    };
    b.oncontextmenu = (e) => {
      e.preventDefault();
      if (pool[n] && --pool[n] <= 0) delete pool[n];
      renderPool();
    };
    $('dq').appendChild(b);
  });

  const bump = (d: number) => {
    $<HTMLInputElement>('dmod').value = String(Math.max(-99, Math.min(99, mod() + d)));
    renderPool();
  };
  $('dmMinus').onclick = () => bump(-1);
  $('dmPlus').onclick = () => bump(1);
  $('dmod').oninput = renderPool;
  $('dclear').onclick = () => {
    for (const k of Object.keys(pool)) delete pool[+k];
    $<HTMLInputElement>('dmod').value = '0';
    renderPool();
  };
  $('droll').onclick = () => {
    if (Object.keys(pool).length) roll(poolExpr());
  };
  const rollFree = () => {
    const v = $<HTMLInputElement>('dexpr').value;
    if (v.trim()) roll(v);
  };
  $('dgo2').onclick = rollFree;
  $('dexpr').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') rollFree();
  });
  $('dadv').onclick = () => roll('2d20kh1' + modStr());
  $('ddis').onclick = () => roll('2d20kl1' + modStr());
  initMacros(roll, () => (Object.keys(pool).length ? poolExpr() : ''));
  renderPool();
}
