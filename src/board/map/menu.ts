import type { Token } from '../../shared/types';
import { $, icons } from '../dom';
import { RT, S, canControl, getIdentityMode, getPlayerAccountName, send, setIdentityMode, tokOf } from '../state';
import { COND_LABEL, COND_OK } from '../../shared/constants';
import { condColor, condIcon, condKey } from './condIcons';

/** duração (rodadas) aplicada à próxima condição ligada pelo mestre; 0 = indefinida */
let condDur = 0;
import { editInit } from '../table/initiative';
import { openSheet } from '../documents/sheet';

const menu = () => $('menu');
const modal = () => $('tokenStatModal');

export function hideMenu(): void {
  menu().classList.remove('open');
}
function hideStatModal(): void {
  modal().classList.remove('open');
}

type ModalKind = 'hpMax' | 'hpDelta' | 'peMax' | 'peDelta' | 'rename' | 'color';

let activeModal: { kind: ModalKind; tokenId: string } | null = null;

function openStatModal(kind: ModalKind, t: Token): void {
  activeModal = { kind, tokenId: t.id };
  const isHp = kind === 'hpMax' || kind === 'hpDelta';
  const isDelta = kind === 'hpDelta' || kind === 'peDelta';
  const isMax = kind === 'hpMax' || kind === 'peMax';
  const isRename = kind === 'rename';
  const isColor = kind === 'color';

  $('tsmKicker').textContent = t.name;
  $('tsmTitle').textContent =
    kind === 'hpMax'
      ? 'Definir HP Máximo'
      : kind === 'hpDelta'
        ? 'Alterar HP'
        : kind === 'peMax'
          ? 'Definir Mana (PE) Máxima'
          : kind === 'peDelta'
            ? 'Alterar Mana (PE)'
            : kind === 'color'
              ? 'Cor do Personagem'
              : 'Renomear Personagem';

  $('tsmMeter').style.display = isDelta ? 'flex' : 'none';
  $('tsmDeltaBody').style.display = isDelta ? 'flex' : 'none';
  $('tsmMaxBody').style.display = isMax ? 'flex' : 'none';
  $('tsmRenameBody').style.display = isRename ? 'flex' : 'none';
  $('tsmColorBody').style.display = isColor ? 'flex' : 'none';

  if (isDelta) {
    const cur = (isHp ? t.hp : t.pe) ?? 0;
    const max = (isHp ? (t.maxHp ?? t.hp) : (t.maxPe ?? t.pe)) ?? Math.max(1, cur);
    const pct = max > 0 ? Math.max(0, Math.min(100, (cur / max) * 100)) : 0;
    $('tsmMeterLbl').textContent = isHp ? 'HP (Vida)' : 'PE (Energia / Mana)';
    $('tsmMeterVal').textContent = `${cur} / ${max}`;
    const fill = $('tsmMeterFill');
    fill.style.width = `${pct}%`;
    fill.style.background = isHp ? '#D96B5E' : '#5B8FD9';
    $('tsmDeltaLbl').textContent = isHp ? 'Dano (-) ou Cura (+)' : 'Gasto (-) ou Recuperação (+)';
    const deltaIn = $<HTMLInputElement>('tsmDeltaIn');
    deltaIn.value = '';
    modal().classList.add('open');
    setTimeout(() => deltaIn.focus(), 20);
  } else if (isMax) {
    const cur = isHp ? t.hp : t.pe;
    const max = isHp ? (t.maxHp ?? t.hp) : (t.maxPe ?? t.pe);
    const maxIn = $<HTMLInputElement>('tsmMaxIn');
    const curIn = $<HTMLInputElement>('tsmCurIn');
    maxIn.value = max != null ? String(max) : '';
    curIn.value = cur != null ? String(cur) : '';
    $('tsmClearBar').style.display = max != null ? '' : 'none';
    modal().classList.add('open');
    setTimeout(() => {
      maxIn.focus();
      maxIn.select();
    }, 20);
  } else if (isColor) {
    const startCol = (t.color || '#E74C3C').toUpperCase();
    const initials = t.name.trim().slice(0, 2).toUpperCase() || '??';
    const preview = $('tsmColorTokenPreview');
    preview.textContent = t.img ? '' : initials;
    preview.style.backgroundImage = t.img ? `url(${t.img})` : 'none';
    const colIn = $<HTMLInputElement>('tsmColorIn');
    const syncColor = (hex: string) => {
      const up = hex.toUpperCase();
      colIn.value = hex.toLowerCase();
      preview.style.backgroundColor = up;
      preview.style.borderColor = up;
      $('tsmColorHex').textContent = up;
      $('tsmColorPalette')
        .querySelectorAll<HTMLElement>('[data-col]')
        .forEach((b) => {
          b.classList.toggle('on', (b.dataset.col || '').toUpperCase() === up);
        });
    };
    syncColor(startCol);
    modal().classList.add('open');
  } else {
    const nameIn = $<HTMLInputElement>('tsmNameIn');
    nameIn.value = t.name;
    modal().classList.add('open');
    setTimeout(() => {
      nameIn.focus();
      nameIn.select();
    }, 20);
  }
  icons();
}

export function renameToken(id: string): void {
  const t = tokOf(id);
  if (t) openStatModal('rename', t);
}

export function showMenu(id: string, x: number, y: number): void {
  const t = tokOf(id);
  if (!t || !canControl(t)) return;
  RT.menuId = id;
  const m = menu();
  m.querySelectorAll<HTMLElement>('[data-sz]').forEach((b) =>
    b.classList.toggle('on', +(b.dataset.sz as string) === (t.size || 1)),
  );
  $('mNoImg').style.display = t.img ? '' : 'none';
  $('mConds').innerHTML = COND_OK.map((c) => {
    const on = (t.conds || []).includes(c),
      left = t.condT?.[c];
    return `<button type="button" data-cond="${c}" class="cb-${condKey(c)}${on ? ' on' : ''}" style="--cc:${condColor(c)}" title="${COND_LABEL[c]}" aria-pressed="${on}"><span class="ci">${condIcon(c)}</span><span class="cn">${COND_LABEL[c]}</span>${on && left ? `<em>${left}</em>` : ''}</button>`;
  }).join('');
  $('mCondT')
    .querySelectorAll<HTMLElement>('[data-t]')
    .forEach((b) => b.classList.toggle('on', +(b.dataset.t as string) === condDur));
  $('mFree').style.display = t.owner ? '' : 'none';

  const idBtn = document.getElementById('mIdentity');
  const idTxt = document.getElementById('mIdentityTxt');
  if (idBtn && idTxt) {
    const isMine = t.owner === S.me;
    idBtn.style.display = isMine ? '' : 'none';
    const usingPlayer = getIdentityMode() === 'player';
    idTxt.textContent = usingPlayer
      ? `Usar "${t.name}" na mesa`
      : `Usar meu nome (${getPlayerAccountName() || 'Jogador'})`;
  }

  m.classList.add('open');
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(x, innerWidth - r.width - 8) + 'px';
  m.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
}

export function initMenu(): void {
  document.addEventListener('click', (e) => {
    if (!menu().contains(e.target as Node)) hideMenu();
    if (e.target === modal()) hideStatModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      hideMenu();
      hideStatModal();
    }
  });

  const withToken = (fn: (t: Token) => void) => () => {
    const t = tokOf(RT.menuId);
    hideMenu();
    if (t) fn(t);
  };

  $('mRename').onclick = () => {
    const id = RT.menuId;
    hideMenu();
    if (id) renameToken(id);
  };
  $('mColor').onclick = withToken((t) => openStatModal('color', t));
  $<HTMLInputElement>('mColorIn').oninput = (e) => {
    if (RT.menuId) send({ type: 'editToken', id: RT.menuId, color: (e.target as HTMLInputElement).value });
  };
  $<HTMLInputElement>('mColorIn').onchange = hideMenu;
  $('mImg').onclick = () => {
    $('tokFile2').click();
    hideMenu();
  };
  $('mNoImg').onclick = () => {
    if (RT.menuId) send({ type: 'editToken', id: RT.menuId, img: null });
    hideMenu();
  };

  $('mConds').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cond]');
    const t = tokOf(RT.menuId);
    if (!b || !t) return;
    const c = b.dataset.cond as string;
    const cur = new Set(t.conds || []);
    if (cur.has(c)) cur.delete(c);
    else cur.add(c);
    const adding = cur.has(c);
    send({
      type: 'editToken',
      id: t.id,
      conds: [...cur],
      ...(adding && S.master && condDur > 0 ? { condT: { [c]: condDur } } : {}),
    });
    b.classList.toggle('on', adding);
    b.setAttribute('aria-pressed', String(adding));
    b.querySelector('em')?.remove();
    if (adding && S.master && condDur > 0) b.insertAdjacentHTML('beforeend', `<em>${condDur}</em>`);
  });
  $('mCondT').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-t]');
    if (!b) return;
    condDur = +(b.dataset.t as string);
    $('mCondT')
      .querySelectorAll<HTMLElement>('[data-t]')
      .forEach((x) => x.classList.toggle('on', x === b));
  });
  $('mSheet').onclick = withToken((t) => openSheet(t.id, t.name));
  $('mInit').onclick = () => {
    const id = RT.menuId;
    hideMenu();
    if (id) void editInit(id);
  };

  $('mHp').onclick = withToken((t) => openStatModal('hpMax', t));
  $('mDmg').onclick = withToken((t) => {
    if (t.hp == null) return openStatModal('hpMax', t);
    openStatModal('hpDelta', t);
  });
  $('mPe').onclick = withToken((t) => openStatModal('peMax', t));
  $('mPeUse').onclick = withToken((t) => {
    if (t.pe == null) return openStatModal('peMax', t);
    openStatModal('peDelta', t);
  });

  menu()
    .querySelectorAll<HTMLElement>('[data-sz]')
    .forEach(
      (b) =>
        (b.onclick = () => {
          if (RT.menuId) send({ type: 'editToken', id: RT.menuId, size: +(b.dataset.sz as string) });
          hideMenu();
        }),
    );

  const mIdEl = document.getElementById('mIdentity');
  if (mIdEl)
    mIdEl.onclick = () => {
      const next = getIdentityMode() === 'player' ? 'character' : 'player';
      setIdentityMode(next);
      document.querySelectorAll<HTMLElement>('[data-idmode]').forEach((btn) => {
        btn.classList.toggle('on', btn.dataset.idmode === next);
      });
      hideMenu();
    };

  $('mFree').onclick = () => {
    if (RT.menuId) send({ type: 'freeToken', id: RT.menuId });
    hideMenu();
  };
  $('mDel').onclick = () => {
    const t = tokOf(RT.menuId);
    if (t) send({ type: 'removeToken', id: t.id });
    hideMenu();
  };

  // Eventos do modal estilizado TESSERA
  $('tsmClose').onclick = hideStatModal;
  $('tsmColorCancel').onclick = hideStatModal;
  const setModalColor = (hex: string) => {
    const up = hex.toUpperCase();
    $<HTMLInputElement>('tsmColorIn').value = hex.toLowerCase();
    const preview = $('tsmColorTokenPreview');
    preview.style.backgroundColor = up;
    preview.style.borderColor = up;
    $('tsmColorHex').textContent = up;
    $('tsmColorPalette')
      .querySelectorAll<HTMLElement>('[data-col]')
      .forEach((b) => {
        b.classList.toggle('on', (b.dataset.col || '').toUpperCase() === up);
      });
  };
  $('tsmColorPalette')
    .querySelectorAll<HTMLElement>('[data-col]')
    .forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.col) setModalColor(btn.dataset.col);
      };
    });
  $<HTMLInputElement>('tsmColorIn').oninput = (e) => setModalColor((e.target as HTMLInputElement).value);
  $('tsmColorApply').onclick = () => {
    if (!activeModal || activeModal.kind !== 'color') return;
    send({ type: 'editToken', id: activeModal.tokenId, color: $<HTMLInputElement>('tsmColorIn').value });
    hideStatModal();
  };
  $('tsmRenameCancel').onclick = hideStatModal;

  const applyDelta = (delta: number) => {
    if (!activeModal || isNaN(delta) || delta === 0) return;
    const t = tokOf(activeModal.tokenId);
    if (!t) return hideStatModal();
    if (activeModal.kind === 'hpDelta' && t.hp != null) {
      const max = t.maxHp ?? t.hp;
      send({ type: 'editToken', id: t.id, hp: Math.max(0, Math.min(max, t.hp + delta)) });
    } else if (activeModal.kind === 'peDelta' && t.pe != null) {
      const max = t.maxPe ?? t.pe;
      send({ type: 'editToken', id: t.id, pe: Math.max(0, Math.min(max, t.pe + delta)) });
    }
    hideStatModal();
  };

  $('tsmQuickBtns')
    .querySelectorAll<HTMLElement>('[data-delta]')
    .forEach((btn) => {
      btn.onclick = () => applyDelta(Number(btn.dataset.delta));
    });

  $('tsmDeltaApply').onclick = () => applyDelta(Number($<HTMLInputElement>('tsmDeltaIn').value));
  $<HTMLInputElement>('tsmDeltaIn').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyDelta(Number($<HTMLInputElement>('tsmDeltaIn').value));
  });

  $('tsmFullBtn').onclick = () => {
    if (!activeModal) return;
    const t = tokOf(activeModal.tokenId);
    if (!t) return hideStatModal();
    if (activeModal.kind === 'hpDelta' && t.hp != null) {
      send({ type: 'editToken', id: t.id, hp: t.maxHp ?? t.hp });
    } else if (activeModal.kind === 'peDelta' && t.pe != null) {
      send({ type: 'editToken', id: t.id, pe: t.maxPe ?? t.pe });
    }
    hideStatModal();
  };

  const applyMax = () => {
    if (!activeModal) return;
    const t = tokOf(activeModal.tokenId);
    if (!t) return hideStatModal();
    const maxVal = parseInt($<HTMLInputElement>('tsmMaxIn').value, 10);
    const curRaw = $<HTMLInputElement>('tsmCurIn').value.trim();
    if (isNaN(maxVal) || maxVal < 1) return;
    const curVal = curRaw === '' ? maxVal : Math.max(0, Math.min(maxVal, parseInt(curRaw, 10) || 0));
    if (activeModal.kind === 'hpMax') {
      send({ type: 'editToken', id: t.id, hp: curVal, maxHp: maxVal });
    } else if (activeModal.kind === 'peMax') {
      send({ type: 'editToken', id: t.id, pe: curVal, maxPe: maxVal });
    }
    hideStatModal();
  };

  $('tsmMaxApply').onclick = applyMax;
  [$<HTMLInputElement>('tsmMaxIn'), $<HTMLInputElement>('tsmCurIn')].forEach((inp) => {
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applyMax();
    });
  });

  $('tsmClearBar').onclick = () => {
    if (!activeModal) return;
    const t = tokOf(activeModal.tokenId);
    if (!t) return hideStatModal();
    if (activeModal.kind === 'hpMax') send({ type: 'editToken', id: t.id, hp: null });
    else if (activeModal.kind === 'peMax') send({ type: 'editToken', id: t.id, pe: null });
    hideStatModal();
  };

  const applyRename = () => {
    if (!activeModal) return;
    const name = $<HTMLInputElement>('tsmNameIn').value.trim();
    if (name) send({ type: 'editToken', id: activeModal.tokenId, name });
    hideStatModal();
  };

  $('tsmRenameApply').onclick = applyRename;
  $<HTMLInputElement>('tsmNameIn').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyRename();
  });
}
