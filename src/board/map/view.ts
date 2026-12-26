import type { Token } from '../../shared/types';
import { $, esc, icons, toast } from '../dom';
import { COLS, letter, ROWS, RT, S, canControl, setGridSize } from '../state';
import { COND_LABEL } from '../../shared/constants';
import { condAura, condChip, condColor, condIcon } from './condIcons';
import { renderInit } from '../table/initiative';
import { loadNotes } from '../documents/notes';
import { applyLite, isLite, toggleLite } from './lite';
import { renderPortals } from './portals';
import { syncPanelLayout } from '../ui/panels';
import { refreshAreaLabels, setMode } from './tools';

export const board = () => $('board');
const frame = () => $('frame');

// ---------- cabeçalhos da grade e névoa ----------
const fogCells: HTMLElement[] = [];
export function buildGrid(): void {
  ['colsHdr', 'rowsHdr', 'fog'].forEach((id) => {
    $(id).innerHTML = '';
  });
  fogCells.length = 0;
  document.getElementById('frame')!.style.setProperty('--cols', String(COLS));
  document.getElementById('frame')!.style.setProperty('--rows', String(ROWS));
  for (const id of ['areas', 'ruler']) document.getElementById(id)?.setAttribute('viewBox', `0 0 ${COLS} ${ROWS}`);
  CELL_PX = COLS * ROWS > 1000 ? 6 : 16;
  applyLite();
  if (!document.getElementById('fogCanvas')) {
    const f = document.createElement('canvas');
    f.id = 'fogCanvas';
    $('fog').appendChild(f);
  }
  bodyCv.width = wispCv.width = COLS * CELL_PX;
  bodyCv.height = wispCv.height = ROWS * CELL_PX;
  for (let i = 0; i < COLS; i++) $('colsHdr').insertAdjacentHTML('beforeend', `<div class="hdr">${letter(i)}</div>`);
  for (let i = 1; i <= ROWS; i++) $('rowsHdr').insertAdjacentHTML('beforeend', `<div class="hdr">${i}</div>`);
  for (let i = 0; i < COLS * ROWS; i++) {
    const d = document.createElement('div');
    d.className = 'fc';
    $('fog').appendChild(d);
    fogCells.push(d);
  }
  // névoa viva: duas camadas de nuvem à deriva, recortadas pelas células encobertas (só decoração, a cobertura é a das células)
  const cloud = document.createElement('div');
  cloud.id = 'fogCloud';
  cloud.innerHTML = '<i class="fcl base"></i><i class="fcl a"></i><i class="fcl b"></i>';
  const wisp = document.createElement('div');
  wisp.id = 'fogWisp';
  wisp.innerHTML = '<i class="fcl a"></i><i class="fcl b"></i>';
  $('fog').appendChild(wisp);
  $('fog').appendChild(cloud);
  updateFogMask();
}

/** aplica um novo tamanho de mapa vindo do servidor; devolve true se a grade foi refeita */
export function applyGridSize(cols?: number, rows?: number): boolean {
  if (!setGridSize(cols || 21, rows || 12)) return false;
  buildGrid();
  fit();
  initialZoom();
  drawMini();
  return true;
}
// máscaras da névoa: o corpo (borda suave, vaza um pouco para as casas vizinhas) e os fiapos (halo mais largo e tênue)
let CELL_PX = 16;
const mkCv = () => {
  const c = document.createElement('canvas');
  c.width = COLS * CELL_PX;
  c.height = ROWS * CELL_PX;
  return c;
};
const CELL_MIN = 34,
  ZMAX = 8;
const bodyCv = mkCv(),
  wispCv = mkCv();
const tmpCv = document.createElement('canvas');
let maskRaf = 0;
/** os retângulos das casas encobertas são desenhados uma vez e só então borrados (borrar por retângulo era o que travava mapas grandes) */
function paintMask(cv: HTMLCanvasElement, blur: number, grow: number, passes: number): string {
  const ctx = cv.getContext('2d'),
    tctx = tmpCv.getContext('2d');
  if (!ctx || !tctx) return '';
  const k = CELL_PX / 16;
  tmpCv.width = cv.width;
  tmpCv.height = cv.height;
  tctx.fillStyle = '#000';
  const EDGE = 40 * k,
    gr = grow * k; // casas na borda do mapa estendem a névoa para fora, para ela não esmaecer no limite
  fogCells.forEach((d, i) => {
    if (!d.classList.contains('on')) return;
    const c = i % COLS,
      r = Math.floor(i / COLS);
    const x0 = c * CELL_PX - gr - (c === 0 ? EDGE : 0),
      y0 = r * CELL_PX - gr - (r === 0 ? EDGE : 0);
    const x1 = (c + 1) * CELL_PX + gr + (c === COLS - 1 ? EDGE : 0),
      y1 = (r + 1) * CELL_PX + gr + (r === ROWS - 1 ? EDGE : 0);
    tctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  });
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.filter = `blur(${blur * k}px)`;
  for (let p = 0; p < passes; p++) ctx.drawImage(tmpCv, 0, 0);
  ctx.filter = 'none';
  return `url(${cv.toDataURL('image/png')})`;
}
/** modo desempenho: a névoa é um único canvas borrado, sem camadas animadas nem máscaras */
function paintFogCanvas(): void {
  const el = document.getElementById('fogCanvas') as HTMLCanvasElement | null;
  if (!el) return;
  const g = el.getContext('2d');
  if (!g) return;
  paintMask(bodyCv, 4.5, 1, 3); // reaproveita o corpo borrado como forma
  el.width = bodyCv.width;
  el.height = bodyCv.height;
  g.clearRect(0, 0, el.width, el.height);
  g.drawImage(bodyCv, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = getComputedStyle($('fog')).getPropertyValue('--fog').trim() || '#0b0a0c';
  g.fillRect(0, 0, el.width, el.height);
  g.globalCompositeOperation = 'source-over';
}
function updateFogMask(): void {
  if (maskRaf) return;
  maskRaf = requestAnimationFrame(() => {
    maskRaf = 0;
    if (isLite()) {
      paintFogCanvas();
      return;
    }
    const cloud = document.getElementById('fogCloud'),
      wisp = document.getElementById('fogWisp');
    if (!cloud || !wisp) return;
    const body = paintMask(bodyCv, 4.5, 1, 3),
      halo = paintMask(wispCv, 13, 8, 2);
    cloud.style.setProperty('-webkit-mask-image', body);
    cloud.style.setProperty('mask-image', body);
    wisp.style.setProperty('-webkit-mask-image', halo);
    wisp.style.setProperty('mask-image', halo);
  });
}
/** a névoa de uma casa se desfaz em fumaça que se espalha */
function puff(i: number, wave = 0): void {
  const col = i % COLS,
    row = Math.floor(i / COLS),
    p = document.createElement('i');
  p.className = 'fpuff';
  p.style.left = (col / COLS) * 100 + '%';
  p.style.top = (row / ROWS) * 100 + '%';
  p.style.width = 100 / COLS + '%';
  p.style.height = 100 / ROWS + '%';
  p.style.setProperty('--dx', Math.random() * 120 - 60 + '%');
  p.style.setProperty('--dy', Math.random() * 90 - 55 + '%');
  p.style.setProperty('--s', String(2 + Math.random() * 1.6));
  p.style.animationDelay = wave + Math.random() * 220 + 'ms';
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
function syncColumnHeaderDensity(): void {
  const header = $('colsHdr');
  const cellWidth = header.getBoundingClientRect().width / COLS;
  header.classList.toggle('sparse', cellWidth > 0 && cellWidth < 24);
}
export const applyZ = () => {
  frame().style.transform = `translate(${Z.x}px,${Z.y}px) scale(${Z.z})`;
  syncColumnHeaderDensity();
};

function fit(): void {
  const m = $('main'),
    cs = getComputedStyle(m);
  const w = m.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const h = m.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  frame().style.width = Math.max(240, Math.min(w, ((h - 22) * COLS) / ROWS + 28)) + 'px';
  syncColumnHeaderDensity();
  // as gavetas laterais começam logo abaixo das barras do topo, qualquer que seja a altura delas
  document.documentElement.style.setProperty('--main-top', Math.round(m.getBoundingClientRect().top) + 'px');
}
function zoomAt(f: number, cx: number, cy: number): void {
  const r = frame().getBoundingClientRect(),
    nz = Math.max(1, Math.min(ZMAX, Z.z * f));
  if (nz === Z.z) return;
  const lx = (cx - r.left) / Z.z,
    ly = (cy - r.top) / Z.z,
    bl = r.left - Z.x,
    bt = r.top - Z.y;
  Z.x = cx - lx * nz - bl;
  Z.y = cy - ly * nz - bt;
  Z.z = nz;
  if (nz === 1) {
    Z.x = 0;
    Z.y = 0;
  }
  applyZ();
  drawMini();
}
/** em mapas grandes começa com zoom para as casas ficarem legíveis, no canto superior esquerdo */
function initialZoom(): void {
  const fw = frame().clientWidth - 28,
    cell = fw / COLS;
  Z.z = cell < CELL_MIN ? Math.min(ZMAX, CELL_MIN / cell) : 1;
  Z.x = 0;
  Z.y = 0;
  applyZ();
  if (Z.z > 1) {
    const fr = frame().getBoundingClientRect(),
      mr = $('main').getBoundingClientRect();
    Z.x = mr.left + 8 - fr.left;
    Z.y = mr.top + 8 - fr.top;
    applyZ();
  }
  drawMini();
}
// ---------- minimapa ----------
let miniRaf = 0;
export function drawMini(): void {
  if (miniRaf) return;
  miniRaf = requestAnimationFrame(() => {
    miniRaf = 0;
    drawMiniNow();
  });
}
function drawMiniNow(): void {
  let mm = document.getElementById('minimap');
  const big = COLS * ROWS > 21 * 12 * 1.5;
  if (!mm) {
    if (!big) return;
    mm = document.createElement('div');
    mm.id = 'minimap';
    mm.innerHTML = '<canvas></canvas>';
    $('main').appendChild(mm);
    mm.onpointerdown = (e) => {
      const r = mm!.querySelector('canvas')!.getBoundingClientRect();
      jumpTo((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
  }
  mm.classList.toggle('on', big);
  if (!big) return;
  const cv = mm.querySelector('canvas')!,
    W = 150,
    k = W / COLS;
  cv.width = W;
  cv.height = Math.round(ROWS * k);
  const g = cv.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, cv.width, cv.height);
  g.fillStyle = 'rgba(255,255,255,.08)';
  g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = 'rgba(20,20,30,.85)';
  RT.fogSet.forEach((i) => g.fillRect((i % COLS) * k, Math.floor(i / COLS) * k, k + 0.5, k + 0.5));
  S.tokens.forEach((t) => {
    if (t.col == null) return;
    g.fillStyle = t.owner ? '#5fd38a' : '#e0a050';
    g.fillRect(t.col * k, t.row * k, Math.max(2, k), Math.max(2, k));
  });
  const fr = frame().getBoundingClientRect(),
    mr = $('main').getBoundingClientRect();
  const bw = fr.width - 28 * Z.z,
    bh = fr.height - 22 * Z.z;
  const vx = (mr.left - fr.left) / bw,
    vy = (mr.top - fr.top) / bh,
    vw = mr.width / bw,
    vh = mr.height / bh;
  g.strokeStyle = '#fff';
  g.lineWidth = 1.5;
  const x = Math.max(0, vx) * cv.width,
    y = Math.max(0, vy) * cv.height;
  g.strokeRect(x, y, Math.min(1, vw) * cv.width, Math.min(1, vh) * cv.height);
}
function jumpTo(fx: number, fy: number): void {
  const fr = frame().getBoundingClientRect(),
    mr = $('main').getBoundingClientRect();
  const bw = fr.width - 28 * Z.z,
    bh = fr.height - 22 * Z.z;
  const tx = fr.left + fx * bw,
    ty = fr.top + fy * bh;
  Z.x += mr.left + mr.width / 2 - tx;
  Z.y += mr.top + mr.height / 2 - ty;
  applyZ();
  drawMini();
}
export function initView(): void {
  new ResizeObserver(fit).observe($('main'));
  fit();
  $('main').addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY);
    },
    { passive: false },
  );
  const center = (): [number, number] => {
    const r = $('main').getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  $('zIn').onclick = () => zoomAt(1.3, ...center());
  $('zOut').onclick = () => zoomAt(1 / 1.3, ...center());
  $('liteBtn').onclick = () => {
    const on = toggleLite();
    applyLite();
    updateFogMask();
    toast(on ? 'Modo desempenho ligado: menos efeitos, mais fluidez.' : 'Modo desempenho desligado: todos os efeitos.');
  };
  applyLite();
  $('zReset').onclick = () => {
    Z.z = 1;
    Z.x = 0;
    Z.y = 0;
    applyZ();
    initialZoom();
  };
}

// ---------- papel, sessão, imagem, névoa ----------
export function setMaster(v: boolean): void {
  S.master = v;
  document.body.classList.toggle('master', v);
  $('masterBtn').style.display = 'none';
  $<HTMLSelectElement>('sceneSel').disabled = !v;
  if (!v && RT.mode === 'fog') setMode('move');
  renderTokens();
  renderRoster();
}
export function setSession(v: boolean): void {
  RT.sessionActive = !!v;
  document.body.classList.toggle('session-on', RT.sessionActive);
  const b = document.getElementById('sessionBtn');
  if (b) {
    b.innerHTML = RT.sessionActive
      ? '<span data-lucide="square"></span> Finalizar Sessão'
      : '<span data-lucide="play"></span> Iniciar Sessão';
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
  setTimeout(drawMini, 0);
  const revealed: number[] = [];
  fogCells.forEach((d, i) => {
    const now = RT.fogSet.has(i);
    if (animate && d.classList.contains('on') && !now) revealed.push(i);
    d.classList.toggle('on', now);
  });
  if (animate && revealed.length) {
    // revelando o mapa inteiro a fumaça sai em um sorteio de casas, para não pesar
    const pick = revealed.length > 70 ? revealed.filter(() => Math.random() < 70 / revealed.length) : revealed;
    const big = revealed.length >= 24;
    // revelação em massa: a névoa se dispersa em onda, da esquerda para a direita, antes de a máscara ser trocada
    pick.forEach((i) => puff(i, big ? ((i % COLS) / COLS) * 650 : 0));
    if (big) {
      const cl = [document.getElementById('fogCloud'), document.getElementById('fogWisp')];
      cl.forEach((e) => e?.classList.add('dispersing'));
      window.setTimeout(() => {
        updateFogMask();
        window.setTimeout(
          () =>
            cl.forEach((e) => {
              e?.classList.remove('dispersing');
              e?.classList.add('returning');
              window.setTimeout(() => e?.classList.remove('returning'), 500);
            }),
          40,
        );
      }, 950);
      renderRoster();
      return;
    }
  }
  updateFogMask();
  renderRoster();
}

// ---------- renderização ----------
export function renderAll(): void {
  renderScenes();
  renderTokens();
  renderRoster();
  renderInit();
}

export function renderScenes(): void {
  if (S.master) loadNotes();
  renderPortals();
  $('sceneSel').innerHTML = S.scenes
    .map((s) => `<option value="${esc(s.id)}" ${s.id === S.current ? 'selected' : ''}>${esc(s.name)}</option>`)
    .join('');
}

const tokEls = new Map<string, HTMLElement>();
export const tokEl = (id: string): HTMLElement | undefined => tokEls.get(id);

/** marca os peões selecionados e mostra/oculta o aviso do grupo */
export function renderSel(): void {
  for (const id of [...RT.sel]) if (!tokEls.has(id)) RT.sel.delete(id);
  tokEls.forEach((el, id) => el.classList.toggle('sel', RT.sel.has(id)));
  let bar = document.getElementById('selInfo');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'selInfo';
    bar.setAttribute('role', 'status');
    bar.innerHTML =
      '<span class="si-n"></span><span class="si-h">arraste um deles para mover o grupo</span><button type="button" class="si-x" title="Limpar seleção (Esc)">Limpar</button>';
    (bar.querySelector('.si-x') as HTMLElement).onclick = () => {
      RT.sel.clear();
      renderSel();
    };
    document.body.appendChild(bar);
  }
  const n = RT.sel.size;
  bar.style.display = n ? 'flex' : 'none';
  (bar.querySelector('.si-n') as HTMLElement).textContent = n === 1 ? '1 selecionado' : `${n} selecionados`;
}
/** peão sendo arrastado (não reposicionar enquanto o jogador segura) */
export const dragRef: { id: string | null } = { id: null };

const hpColor = (t: Token) => {
  const r = (t.hp ?? 0) / (t.maxHp || 1);
  return r > 0.5 ? '#79B889' : r > 0.25 ? '#E0B05C' : '#D96B5E';
};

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
  if (dragRef.id) {
    hideTokenCard();
    return;
  }
  const card = ensureTokenCard();
  const hasHp = has(t.hp),
    hasPe = has(t.pe);
  const hpPct = hasHp ? Math.max(0, Math.min(100, ((t.hp as number) / (t.maxHp || 1)) * 100)) : 0;
  const pePct = hasPe ? Math.max(0, Math.min(100, ((t.pe as number) / (t.maxPe || 1)) * 100)) : 0;
  const coord = `${letter(t.col)}${t.row + 1}`;
  const condsHtml =
    t.conds && t.conds.length
      ? `<div class="ttc-conds">${t.conds.map((c) => `<span class="ttc-cond" style="--cc:${condColor(c)}">${condIcon(c)} ${esc(COND_LABEL[c as keyof typeof COND_LABEL] || '')}${t.condT?.[c] ? ` <em>${t.condT[c]} ${t.condT[c] === 1 ? 'rodada' : 'rodadas'}</em>` : ''}</span>`).join('')}</div>`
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
    ${
      hasHp || hasPe
        ? `<div class="ttc-vitals">
      ${
        hasHp
          ? `<div class="ttc-stat">
        <div class="ttc-stat-row"><span>PV / HP</span><b>${t.hp} / ${t.maxHp}</b></div>
        <div class="ttc-track"><i style="width:${hpPct}%;background:${hpColor(t)}"></i></div>
      </div>`
          : ''
      }
      ${
        hasPe
          ? `<div class="ttc-stat">
        <div class="ttc-stat-row"><span>PE / Mana</span><b>${t.pe} / ${t.maxPe}</b></div>
        <div class="ttc-track"><i style="width:${pePct}%;background:#5B9BD5"></i></div>
      </div>`
          : ''
      }
    </div>`
        : ''
    }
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
  const onBoard = S.tokens.filter((t) => !t.staged);
  renderTray();
  drawMini();
  const ids = new Set(onBoard.map((t) => t.id));
  for (const [id, el] of tokEls)
    if (!ids.has(id)) {
      el.remove();
      tokEls.delete(id);
    }
  const seen: Record<string, number> = {};
  onBoard.forEach((t) => {
    let el = tokEls.get(t.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'token';
      el.dataset.id = t.id;
      el.addEventListener('pointerenter', () => {
        const cur = S.tokens.find((x) => x.id === t.id);
        if (cur) showTokenCard(cur, el!);
      });
      el.addEventListener('pointerleave', hideTokenCard);
      el.addEventListener('pointerdown', hideTokenCard);
      board().appendChild(el);
      tokEls.set(t.id, el);
    }
    const sz = t.size || 1,
      k = t.col + ',' + t.row,
      n = (seen[k] = (seen[k] || 0) + 1);
    const hasHp = has(t.hp),
      hasPe = has(t.pe);
    el.style.background = t.img ? `center/cover url(${t.img})` : t.color;
    el.style.borderColor = t.img ? t.color : '#fff';
    el.style.width = `calc(100% / ${COLS} * ${sz - 0.2})`;
    el.style.fontSize = 1.3 * sz + 'cqw';
    el.style.cursor = canControl(t) ? '' : 'not-allowed';
    // a aura só é recriada quando o conjunto de condições muda (senão a animação reinicia a cada atualização do token)
    const fxSig = (t.conds || []).join('');
    const keepFx = el.dataset.fx === fxSig ? el.querySelector(':scope > .cfxw') : null;
    keepFx?.remove();
    const cl = t.conds || [],
      shown = cl.slice(0, 4),
      more = cl.length - shown.length;
    el.innerHTML =
      (t.img ? '' : esc(t.name.slice(0, 2).toUpperCase())) +
      (cl.length
        ? `<span class="conds">${shown.map((c) => condChip(c, esc(COND_LABEL[c as keyof typeof COND_LABEL] || ''), t.condT?.[c])).join('')}${
            more > 0
              ? `<i class="cbadge cb-more" title="${esc(
                  cl
                    .slice(4)
                    .map((c) => COND_LABEL[c as keyof typeof COND_LABEL] || '')
                    .join(', '),
                )}">+${more}</i>`
              : ''
          }</span>`
        : '') +
      (hasHp || hasPe
        ? `<span class="bars">` +
          (hasHp
            ? `<span class="bar1"><b style="width:${Math.max(0, Math.min(100, ((t.hp as number) / (t.maxHp || 1)) * 100))}%;background:${hpColor(t)}"></b></span>`
            : '') +
          (hasPe
            ? `<span class="bar1"><b style="width:${Math.max(0, Math.min(100, ((t.pe as number) / (t.maxPe || 1)) * 100))}%;background:#3b82f6"></b></span>`
            : '') +
          `</span>`
        : '') +
      `<span class="lbl">${esc(t.name)}</span>`;
    el.dataset.fx = fxSig;
    if (keepFx) el.prepend(keepFx);
    else if (cl.length) el.insertAdjacentHTML('afterbegin', condAura(cl));
    el.classList.toggle('has-cond', cl.length > 0);
    el.title =
      `${t.name} — ${letter(t.col)}${t.row + 1}` +
      (hasHp ? ` — HP ${t.hp}/${t.maxHp}` : '') +
      (hasPe ? ` — PE ${t.pe}/${t.maxPe}` : '') +
      (t.ownerName ? ` — de ${t.ownerName}` : '');
    el.classList.toggle('turn', !!S.init.started && S.init.turnId === t.id);
    el.classList.toggle('b1', hasHp !== hasPe);
    el.classList.toggle('b2', hasHp && hasPe);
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

/** bandeja lateral: personagens criados que ainda não foram enviados ao mapa (só quem criou os vê) */
function renderTray(): void {
  const el = $('tray'),
    list = S.tokens.filter((t) => t.staged);
  document.body.classList.toggle('tray-open', list.length > 0);
  el.hidden = list.length === 0;
  syncPanelLayout();
  el.innerHTML = list.length
    ? `<div class="tr-head"><b>Guardados</b><small>Arraste e solte no mapa</small></div>` +
      list
        .map((t) => {
          const av = t.img
            ? `background-image:url(${t.img});border-color:${esc(t.color)}`
            : `background:${esc(t.color)}`;
          return `<div class="tr-item" data-id="${esc(t.id)}" title="Arraste até o ponto do mapa onde quer colocá-lo">
        <span class="tr-av" style="${av}">${t.img ? '' : esc(t.name.slice(0, 2).toUpperCase())}</span>
        <span class="tr-nm">${esc(t.name)}</span>
        <span class="tr-act"><button type="button" data-del title="Tirar da espera" aria-label="Remover ${esc(t.name)}">Remover</button></span>
      </div>`;
        })
        .join('')
    : '';
}

/** o peão está inteiro sob neblina? */
function underFog(t: Token): boolean {
  if (!RT.fogSet.size) return false;
  const z = t.size || 1;
  for (let dx = 0; dx < z; dx++)
    for (let dy = 0; dy < z; dy++) if (!RT.fogSet.has((t.row + dy) * COLS + t.col + dx)) return false;
  return true;
}

export function renderRoster(): void {
  const r = $('roster');
  r.innerHTML = '';
  // a barra mostra só quem está no mapa e fora da neblina (guardados na bandeja e peões encobertos não aparecem)
  S.tokens
    .filter((t) => !t.staged && !underFog(t))
    .forEach((t) => {
      const c = document.createElement('div');
      c.className = 'chip';
      const dot = t.img ? `background-image:url(${t.img});border-color:${t.color}` : `background:${t.color}`;
      const hp = has(t.hp)
        ? ` <small style="display:inline-flex;align-items:center;gap:2px"><span data-lucide="heart"></span>${t.hp}/${t.maxHp}</small>`
        : '';
      const pe = has(t.pe)
        ? ` <small style="display:inline-flex;align-items:center;gap:2px"><span data-lucide="zap"></span>${t.pe}/${t.maxPe}</small>`
        : '';
      // mesma persona em outros cenários (só o mestre recebe essa lista)
      const g = t.gid || t.id;
      const others = S.scenes
        .filter((sc) => sc.id !== S.current && (sc.tokens || []).some((x) => (x.gid || x.id) === g))
        .map((sc) => esc(sc.name));
      const where = others.length
        ? ` <small style="opacity:.6" title="Também em: ${others.join(', ')}">(${others.join(', ')})</small>`
        : '';
      c.innerHTML = `<span class="nm" style="cursor:default"><i style="${dot}"></i>${esc(t.name)}${where}${hp}${pe}</span>`;
      r.appendChild(c);
    });
  icons();
}
