import type { Token } from '../shared/types';
import { $, esc, icons } from './dom';
import { COLS, LETTERS, ROWS, RT, S, canControl } from './state';
import { COND_LABEL } from '../shared/constants';
import { condIcon } from './condIcons';
import { renderInit } from './initiative';
import { loadNotes } from './notes';
import { refreshAreaLabels, setMode } from './tools';

export const board = () => $('board');
const frame = () => $('frame');

// ---------- cabeçalhos da grade e névoa ----------
const fogCells: HTMLElement[] = [];
const noMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function buildGrid(): void {
  for (let i = 0; i < COLS; i++) $('colsHdr').insertAdjacentHTML('beforeend', `<div class="hdr">${LETTERS[i]}</div>`);
  for (let i = 1; i <= ROWS; i++) $('rowsHdr').insertAdjacentHTML('beforeend', `<div class="hdr">${i}</div>`);
  for (let i = 0; i < COLS * ROWS; i++) { const d = document.createElement('div'); d.className = 'fc'; $('fog').appendChild(d); fogCells.push(d); }
  // névoa viva: duas camadas de nuvem à deriva, recortadas pelas células encobertas (só decoração, a cobertura é a das células)
  const cloud = document.createElement('div'); cloud.id = 'fogCloud'; cloud.innerHTML = '<i class="fcl a"></i><i class="fcl b"></i>';
  $('fog').appendChild(cloud);
  updateFogMask();
}

// máscara em alta resolução, célula a célula: a nuvem para exatamente nas bordas da névoa (sem vazar para casas reveladas)
const CELL_PX = 16;
const maskCv = document.createElement('canvas'); maskCv.width = COLS * CELL_PX; maskCv.height = ROWS * CELL_PX;
let maskRaf = 0;
function updateFogMask(): void {
  if (maskRaf) return;
  maskRaf = requestAnimationFrame(() => {
    maskRaf = 0;
    const cloud = document.getElementById('fogCloud'), ctx = maskCv.getContext('2d');
    if (!cloud || !ctx) return;
    ctx.clearRect(0, 0, maskCv.width, maskCv.height); ctx.fillStyle = '#000';
    fogCells.forEach((d, i) => { if (d.classList.contains('on')) ctx.fillRect((i % COLS) * CELL_PX, Math.floor(i / COLS) * CELL_PX, CELL_PX, CELL_PX); });
    const url = `url(${maskCv.toDataURL('image/png')})`;
    cloud.style.setProperty('-webkit-mask-image', url); cloud.style.setProperty('mask-image', url);
  });
}
/** a névoa de uma casa se desfaz em fumaça que se espalha */
function puff(i: number): void {
  if (noMotion()) return;
  const col = i % COLS, row = Math.floor(i / COLS), p = document.createElement('i');
  p.className = 'fpuff';
  p.style.left = (col / COLS * 100) + '%'; p.style.top = (row / ROWS * 100) + '%';
  p.style.width = (100 / COLS) + '%'; p.style.height = (100 / ROWS) + '%';
  p.style.setProperty('--dx', (Math.random() * 120 - 60) + '%'); p.style.setProperty('--dy', (Math.random() * 90 - 55) + '%');
  p.style.setProperty('--s', String(2 + Math.random() * 1.6));
  p.style.animationDelay = (Math.random() * 220) + 'ms';
  p.addEventListener('animationend', () => p.remove());
  $('fog').appendChild(p);
}
export const paintFogCell = (i: number, on: boolean) => {
  const was = fogCells[i].classList.contains('on');
  fogCells[i].classList.toggle('on', on);
  if (was && !on) puff(i);
  updateFogMask();
};

// ---------- tamanho e zoom ----------
export const Z = { z: 1, x: 0, y: 0 };
export const applyZ = () => { frame().style.transform = `translate(${Z.x}px,${Z.y}px) scale(${Z.z})`; };

function fit(): void {
  const m = $('main'), cs = getComputedStyle(m);
  const w = m.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const h = m.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  frame().style.width = Math.max(240, Math.min(w, (h - 22) * COLS / ROWS + 28)) + 'px';
}
function zoomAt(f: number, cx: number, cy: number): void {
  const r = frame().getBoundingClientRect(), nz = Math.max(1, Math.min(5, Z.z * f));
  if (nz === Z.z) return;
  const lx = (cx - r.left) / Z.z, ly = (cy - r.top) / Z.z, bl = r.left - Z.x, bt = r.top - Z.y;
  Z.x = cx - lx * nz - bl; Z.y = cy - ly * nz - bt; Z.z = nz;
  if (nz === 1) { Z.x = 0; Z.y = 0; }
  applyZ();
}
export function initView(): void {
  new ResizeObserver(fit).observe($('main')); fit();
  $('main').addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
  const center = (): [number, number] => { const r = $('main').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  $('zIn').onclick = () => zoomAt(1.3, ...center());
  $('zOut').onclick = () => zoomAt(1 / 1.3, ...center());
  $('zReset').onclick = () => { Z.z = 1; Z.x = 0; Z.y = 0; applyZ(); };
}

// ---------- papel, sessão, imagem, névoa ----------
export function setMaster(v: boolean): void {
  S.master = v; document.body.classList.toggle('master', v);
  $('masterBtn').style.display = 'none';
  $<HTMLSelectElement>('sceneSel').disabled = !v;
  if (!v && RT.mode === 'fog') setMode('move');
  renderTokens(); renderRoster();
}
export function setSession(v: boolean): void {
  RT.sessionActive = !!v;
  document.body.classList.toggle('session-on', RT.sessionActive);
  const b = document.getElementById('sessionBtn');
  if (b) {
    b.innerHTML = RT.sessionActive ? '<span data-lucide="square"></span> Finalizar Sessão' : '<span data-lucide="play"></span> Iniciar Sessão';
    b.classList.toggle('danger', RT.sessionActive);
    icons();
  }
}
export function setImage(src: string | null): void {
  board().style.backgroundImage = src ? `url(${src})` : 'none';
  $('empty').style.display = src ? 'none' : 'flex';
}
/** `animate`: só nas mudanças feitas durante o jogo (não ao carregar a mesa ou trocar de cenário) */
export function setFog(arr: number[], animate = false): void {
  RT.fogSet = new Set(arr);
  const revealed: number[] = [];
  fogCells.forEach((d, i) => {
    const now = RT.fogSet.has(i);
    if (animate && d.classList.contains('on') && !now) revealed.push(i);
    d.classList.toggle('on', now);
  });
  if (animate && revealed.length) {
    // revelando o mapa inteiro a fumaça sai em um sorteio de casas, para não pesar
    const pick = revealed.length > 70 ? revealed.filter(() => Math.random() < 70 / revealed.length) : revealed;
    pick.forEach(puff);
  }
  updateFogMask();
}

// ---------- renderização ----------
export function renderAll(): void { renderScenes(); renderTokens(); renderRoster(); renderInit(); }

export function renderScenes(): void {
  if (S.master) loadNotes();
  $('sceneSel').innerHTML = S.scenes.map(s => `<option value="${esc(s.id)}" ${s.id === S.current ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
}

const tokEls = new Map<string, HTMLElement>();
export const tokEl = (id: string): HTMLElement | undefined => tokEls.get(id);

/** marca os peões selecionados e mostra/oculta o aviso do grupo */
export function renderSel(): void {
  for (const id of [...RT.sel]) if (!tokEls.has(id)) RT.sel.delete(id);
  tokEls.forEach((el, id) => el.classList.toggle('sel', RT.sel.has(id)));
  let bar = document.getElementById('selInfo');
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'selInfo'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<span class="si-n"></span><span class="si-h">arraste um deles para mover o grupo</span><button type="button" class="si-x" title="Limpar seleção (Esc)">Limpar</button>';
    (bar.querySelector('.si-x') as HTMLElement).onclick = () => { RT.sel.clear(); renderSel(); };
    document.body.appendChild(bar);
  }
  const n = RT.sel.size;
  bar.style.display = n ? 'flex' : 'none';
  (bar.querySelector('.si-n') as HTMLElement).textContent = n === 1 ? '1 selecionado' : `${n} selecionados`;
}
/** peão sendo arrastado (não reposicionar enquanto o jogador segura) */
export const dragRef: { id: string | null } = { id: null };

const hpColor = (t: Token) => { const r = (t.hp ?? 0) / (t.maxHp || 1); return r > .5 ? '#79B889' : r > .25 ? '#E0B05C' : '#D96B5E'; };

let tokenCardEl: HTMLElement | null = null;
function ensureTokenCard(): HTMLElement {
  if (tokenCardEl && document.body.contains(tokenCardEl)) return tokenCardEl;
  const el = document.createElement('div');
  el.id = 'tsTokenCard';
  el.className = 'ts-token-card';
  el.style.display = 'none';
  document.body.appendChild(el);
  tokenCardEl = el;
  return el;
}

function hideTokenCard(): void {
  if (tokenCardEl) tokenCardEl.style.display = 'none';
}

function showTokenCard(t: Token, anchorEl: HTMLElement): void {
  if (dragRef.id) { hideTokenCard(); return; }
  const card = ensureTokenCard();
  const hasHp = has(t.hp), hasPe = has(t.pe);
  const hpPct = hasHp ? Math.max(0, Math.min(100, (t.hp as number) / (t.maxHp || 1) * 100)) : 0;
  const pePct = hasPe ? Math.max(0, Math.min(100, (t.pe as number) / (t.maxPe || 1) * 100)) : 0;
  const coord = `${LETTERS[t.col]}${t.row + 1}`;
  const condsHtml = t.conds && t.conds.length
    ? `<div class="ttc-conds">${t.conds.map(c => `<span class="ttc-cond">${condIcon(c)} ${esc(COND_LABEL[c as keyof typeof COND_LABEL] || '')}</span>`).join('')}</div>`
    : '';

  const avatarHtml = t.img
    ? `<span class="ttc-avatar" style="background-image:url(${t.img});border-color:${esc(t.color)}"></span>`
    : `<span class="ttc-avatar" style="background:${esc(t.color)}">${esc(t.name.slice(0, 2).toUpperCase())}</span>`;

  card.innerHTML = `
    <div class="ttc-head">
      ${avatarHtml}
      <div class="ttc-title">
        <strong>${esc(t.name)}</strong>
        <small>${coord}${t.ownerName ? ` · ${esc(t.ownerName)}` : ' · NPC / Mestre'}${t.hidden ? ' · Oculto' : ''}</small>
      </div>
    </div>
    ${hasHp || hasPe ? `<div class="ttc-vitals">
      ${hasHp ? `<div class="ttc-stat">
        <div class="ttc-stat-row"><span>PV / HP</span><b>${t.hp} / ${t.maxHp}</b></div>
        <div class="ttc-track"><i style="width:${hpPct}%;background:${hpColor(t)}"></i></div>
      </div>` : ''}
      ${hasPe ? `<div class="ttc-stat">
        <div class="ttc-stat-row"><span>PE / Mana</span><b>${t.pe} / ${t.maxPe}</b></div>
        <div class="ttc-track"><i style="width:${pePct}%;background:#5B9BD5"></i></div>
      </div>` : ''}
    </div>` : ''}
    ${condsHtml}
    <div class="ttc-hint">Clique direito para editar · Duplo clique para renomear</div>
  `;

  card.style.display = 'block';
  const r = anchorEl.getBoundingClientRect();
  const cw = card.offsetWidth || 240;
  const ch = card.offsetHeight || 120;
  let left = r.left + r.width / 2 - cw / 2;
  left = Math.max(12, Math.min(window.innerWidth - cw - 12, left));
  let top = r.top - ch - 10;
  if (top < 12) top = Math.min(window.innerHeight - ch - 12, r.bottom + 10);
  card.style.left = left + 'px';
  card.style.top = top + 'px';
}
const has = (v: number | undefined | null): v is number => v !== undefined && v !== null;

export function renderTokens(): void {
  const ids = new Set(S.tokens.map(t => t.id));
  for (const [id, el] of tokEls) if (!ids.has(id)) { el.remove(); tokEls.delete(id); }
  const seen: Record<string, number> = {};
  S.tokens.forEach(t => {
    let el = tokEls.get(t.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'token';
      el.dataset.id = t.id;
      el.addEventListener('pointerenter', () => {
        const cur = S.tokens.find(x => x.id === t.id);
        if (cur) showTokenCard(cur, el!);
      });
      el.addEventListener('pointerleave', hideTokenCard);
      el.addEventListener('pointerdown', hideTokenCard);
      board().appendChild(el);
      tokEls.set(t.id, el);
    }
    const sz = t.size || 1, k = t.col + ',' + t.row, n = seen[k] = (seen[k] || 0) + 1;
    const hasHp = has(t.hp), hasPe = has(t.pe);
    el.style.background = t.img ? `center/cover url(${t.img})` : t.color;
    el.style.borderColor = t.img ? t.color : '#fff';
    el.style.width = `calc(100% / ${COLS} * ${sz - 0.2})`;
    el.style.fontSize = (1.3 * sz) + 'cqw';
    el.style.cursor = canControl(t) ? '' : 'not-allowed';
    el.innerHTML = (t.img ? '' : esc(t.name.slice(0, 2).toUpperCase())) +
      (t.conds && t.conds.length ? `<span class="conds">${t.conds.map(c => `<i class="cbadge" title="${esc(COND_LABEL[c as keyof typeof COND_LABEL] || '')}">${condIcon(c)}</i>`).join('')}</span>` : '') +
      (hasHp || hasPe ? `<span class="bars">` +
        (hasHp ? `<span class="bar1"><b style="width:${Math.max(0, Math.min(100, (t.hp as number) / (t.maxHp || 1) * 100))}%;background:${hpColor(t)}"></b></span>` : '') +
        (hasPe ? `<span class="bar1"><b style="width:${Math.max(0, Math.min(100, (t.pe as number) / (t.maxPe || 1) * 100))}%;background:#3b82f6"></b></span>` : '') + `</span>` : '') +
      `<span class="lbl">${esc(t.name)}</span>`;
    el.title = `${t.name} — ${LETTERS[t.col]}${t.row + 1}` + (hasHp ? ` — HP ${t.hp}/${t.maxHp}` : '') + (hasPe ? ` — PE ${t.pe}/${t.maxPe}` : '') + (t.ownerName ? ` — de ${t.ownerName}` : '');
    el.classList.toggle('turn', !!S.init.started && S.init.turnId === t.id);
    el.classList.toggle('b1', hasHp !== hasPe); el.classList.toggle('b2', hasHp && hasPe);
    const hpRatio = hasHp ? (t.hp as number) / (t.maxHp || 1) : 1;
    el.classList.toggle('hid', !!t.hidden);
    el.classList.toggle('wounded', hasHp && hpRatio <= 0.5 && hpRatio > 0.25);
    el.classList.toggle('critical', hasHp && hpRatio <= 0.25);
    if (dragRef.id !== t.id) {
      el.style.left = `calc(${t.col} * 100% / ${COLS} + 100% / ${COLS} * .1 + ${(n - 1) * 0.15}cqw)`;
      el.style.top = `calc(${t.row} * 100% / ${ROWS} + 100% / ${ROWS} * .1 + ${(n - 1) * 0.15}cqw)`;
    }
  });
  renderSel();
  refreshAreaLabels();
}

export function renderRoster(): void {
  const r = $('roster'); r.innerHTML = '';
  S.tokens.forEach(t => {
    const c = document.createElement('div'); c.className = 'chip';
    const dot = t.img ? `background-image:url(${t.img});border-color:${t.color}` : `background:${t.color}`;
    const hp = has(t.hp) ? ` <small style="display:inline-flex;align-items:center;gap:2px"><span data-lucide="heart"></span>${t.hp}/${t.maxHp}</small>` : '';
    const pe = has(t.pe) ? ` <small style="display:inline-flex;align-items:center;gap:2px"><span data-lucide="zap"></span>${t.pe}/${t.maxPe}</small>` : '';
    // mesma persona em outros cenários (só o mestre recebe essa lista)
    const g = t.gid || t.id;
    const others = S.scenes.filter(sc => sc.id !== S.current && (sc.tokens || []).some(x => (x.gid || x.id) === g)).map(sc => esc(sc.name));
    const where = others.length ? ` <small style="opacity:.6" title="Também em: ${others.join(', ')}">(${others.join(', ')})</small>` : '';
    c.innerHTML = `<span class="nm" style="cursor:default"><i style="${dot}"></i>${esc(t.name)}${where}${hp}${pe}</span>`;
    r.appendChild(c);
  });
  icons();
}
