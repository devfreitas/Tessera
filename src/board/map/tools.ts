import { cropImage } from './crop';
import { Lock } from 'lucide';
import { iconSvg } from '../../utils/iconSvg';
import type { Area, AreaShape, Token } from '../../shared/types';
import { $, $svg, esc, icons, toast } from '../dom';
import {
  COLS,
  RT,
  ROWS,
  S,
  canControl,
  getIdentityMode,
  getPlayerAccountName,
  pname,
  send,
  setIdentityMode,
  tokOf,
  type IdentityMode,
  type Mode,
} from '../state';
import { portalClick } from './portals';
import {
  Z,
  applyZ,
  drawMini,
  board,
  dragRef,
  paintFogCell,
  renderRoster,
  renderSel,
  renderTokens,
  tokEl,
} from './view';
import { hideMenu, renameToken, showMenu } from './menu';
import { closeTopPanel } from '../ui/panels';

type Cell = { col: number; row: number };
type PointerLike = { clientX: number; clientY: number };

// ---------- modos ----------
/** posiciona a setinha da barra de opções sobre o botão da ferramenta que a abriu */
function pointSubdock(sub: HTMLElement, btn: HTMLElement): void {
  requestAnimationFrame(() => {
    const s = sub.getBoundingClientRect(),
      b = btn.getBoundingClientRect();
    if (!s.width) return;
    const cx = b.left + b.width / 2;
    if (innerWidth > 760) {
      // a barra abre centrada em cima do botão da ferramenta (sem sair da tela)
      const half = s.width / 2,
        left = Math.max(half + 12, Math.min(innerWidth - half - 12, cx));
      sub.style.left = left + 'px';
      sub.style.setProperty('--notch', Math.max(18, Math.min(s.width - 18, cx - (left - half))) + 'px');
    } else {
      sub.style.left = '';
      sub.style.setProperty('--notch', Math.max(18, Math.min(s.width - 18, cx - s.left)) + 'px');
    }
  });
}

export function setMode(m: Mode): void {
  RT.mode = m;
  (
    [
      ['move', 'mMove'],
      ['ruler', 'mRuler'],
      ['areas', 'mAreas'],
      ['fog', 'mFog'],
      ['portals', 'sPortals'],
    ] as const
  ).forEach(([k, id]) => $(id).classList.toggle('on', k === m));
  board().classList.toggle('ruler', m === 'ruler');
  board().classList.toggle('fog', m === 'fog');
  board().classList.toggle('areas', m === 'areas');
  board().classList.toggle('portals', m === 'portals');
  const showRuler = m === 'ruler';
  const showAreas = m === 'areas';
  const showFog = m === 'fog';
  $('rulerTools').style.display = showRuler ? 'flex' : 'none';
  $('areaTools').style.display = showAreas ? 'flex' : 'none';
  $('fogTools').style.display = showFog ? 'flex' : 'none';
  document.body.classList.toggle('subdock-open', showRuler || showAreas || showFog);
  if (showRuler || showAreas || showFog)
    pointSubdock(
      $(showRuler ? 'rulerTools' : showAreas ? 'areaTools' : 'fogTools'),
      $(showRuler ? 'mRuler' : showAreas ? 'mAreas' : 'mFog'),
    );
  hideRuler();
}

function cellAt(e: PointerLike): Cell {
  const b = board().getBoundingClientRect();
  return {
    col: Math.max(0, Math.min(COLS - 1, Math.floor(((e.clientX - b.left) / b.width) * COLS))),
    row: Math.max(0, Math.min(ROWS - 1, Math.floor(((e.clientY - b.top) / b.height) * ROWS))),
  };
}

// ---------- bandeja de personagens guardados ----------
function placeFromTray(id: string, cell: Cell): void {
  send({ type: 'placeToken', id, col: cell.col, row: cell.row });
  if (RT.fogSet.has(cell.row * COLS + cell.col))
    toast('Enviado para uma área nebulosa: os jogadores só o veem quando a névoa for removida.');
}

function initTray(): void {
  const tray = $('tray');
  tray.addEventListener('click', (e) => {
    const item = (e.target as HTMLElement).closest<HTMLElement>('.tr-item');
    if (!item) return;
    const id = item.dataset.id as string;
    if ((e.target as HTMLElement).closest('[data-del]')) send({ type: 'removeToken', id });
  });
  tray.addEventListener('pointerdown', (e) => {
    const item = (e.target as HTMLElement).closest<HTMLElement>('.tr-item');
    if (!item || (e.target as HTMLElement).closest('button') || e.button !== 0) return;
    e.preventDefault();
    const id = item.dataset.id as string;
    const ghost = item.querySelector<HTMLElement>('.tr-av')!.cloneNode(true) as HTMLElement;
    ghost.className = 'tr-ghost tr-av';
    document.body.appendChild(ghost);
    item.classList.add('dragging');
    const move = (ev: PointerEvent) => {
      ghost.style.left = ev.clientX + 'px';
      ghost.style.top = ev.clientY + 'px';
      const b = board().getBoundingClientRect();
      board().classList.toggle(
        'tray-drop',
        ev.clientX >= b.left && ev.clientX <= b.right && ev.clientY >= b.top && ev.clientY <= b.bottom,
      );
    };
    const end = (ev: PointerEvent) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      ghost.remove();
      item.classList.remove('dragging');
      board().classList.remove('tray-drop');
      const b = board().getBoundingClientRect();
      if (
        ev.type === 'pointerup' &&
        ev.clientX >= b.left &&
        ev.clientX <= b.right &&
        ev.clientY >= b.top &&
        ev.clientY <= b.bottom
      )
        placeFromTray(id, cellAt(ev));
    };
    move(e);
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  });
}

// ---------- régua ----------
let rulerStart: Cell | null = null;
let rulerSent = 0,
  rulerLive = false;
function hideRuler(): void {
  rulerStart = null;
  if (rulerLive) {
    rulerLive = false;
    send({ type: 'ruler', a: null });
  }
  $('ruler').style.display = 'none';
  $('rlabel').style.display = 'none';
  $('rCells').innerHTML = '';
}
function rulerPath(a: Cell, c: Cell): Cell[] {
  const dx = c.col - a.col,
    dy = c.row - a.row,
    steps = Math.max(Math.abs(dx), Math.abs(dy));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = steps ? i / steps : 0;
    return { col: Math.round(a.col + dx * t), row: Math.round(a.row + dy * t) };
  });
}
function drawRuler(a: Cell, c: Cell): void {
  if (scope.ruler === 'all') {
    // "Para todos": retransmite (no máx. ~15×/s)
    const now = performance.now();
    if (now - rulerSent > 66 || !rulerLive) {
      rulerSent = now;
      rulerLive = true;
      send({ type: 'ruler', a, c });
    }
  }
  const x1 = a.col + 0.5,
    y1 = a.row + 0.5,
    x2 = c.col + 0.5,
    y2 = c.row + 0.5;
  ['rline', 'rlineBg'].forEach((id) => {
    const el = $svg(id);
    el.setAttribute('x1', String(x1));
    el.setAttribute('y1', String(y1));
    el.setAttribute('x2', String(x2));
    el.setAttribute('y2', String(y2));
  });
  $svg('rStart').setAttribute('cx', String(x1));
  $svg('rStart').setAttribute('cy', String(y1));
  $svg('rEnd').setAttribute('cx', String(x2));
  $svg('rEnd').setAttribute('cy', String(y2));
  $('rCells').innerHTML = rulerPath(a, c)
    .slice(1)
    .map((p) => `<rect x="${p.col + 0.04}" y="${p.row + 0.04}" width="0.92" height="0.92" rx="0.1" class="rcell"/>`)
    .join('');
  $('ruler').style.display = 'block';
  // diagonais: 1ª conta 1 casa, 2ª conta 2, e assim por diante
  const dx = Math.abs(c.col - a.col),
    dy = Math.abs(c.row - a.row);
  const d = Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2);
  const lb = $('rlabel');
  lb.textContent =
    `${d} ${d === 1 ? 'casa' : 'casas'} · ${(d * 1.5).toFixed(1).replace('.', ',')} m` +
    (Math.min(dx, dy) > 1 ? ' · diagonal 1-2-1' : '');
  const midX = (a.col + c.col + 1) / 2,
    midY = (a.row + c.row + 1) / 2;
  lb.style.left = (midX / COLS) * 100 + '%';
  lb.style.top = (midY / ROWS) * 100 + '%';
  lb.style.transform = midY < 1.2 ? 'translate(-50%, 35%)' : 'translate(-50%, -130%)';
  lb.style.display = 'block';
}

// ---------- ping ----------
function doPing(e: PointerLike): void {
  const b = board().getBoundingClientRect();
  send({ type: 'ping', name: pname(), fx: (e.clientX - b.left) / b.width, fy: (e.clientY - b.top) / b.height });
}
export function showPing(m: { fx: number; fy: number; who: string }): void {
  const d = document.createElement('div');
  d.className = 'ping';
  d.style.left = m.fx * 100 + '%';
  d.style.top = m.fy * 100 + '%';
  d.innerHTML = `<span class="ping-ring r1"></span><span class="ping-ring r2"></span><span class="ping-core"></span><span class="ping-tag">${esc(m.who)}</span>`;
  board().appendChild(d);
  setTimeout(() => d.remove(), 2200);
}

// ---------- áreas de efeito ----------
const SVGNS = 'http://www.w3.org/2000/svg';
let areaShape: AreaShape = 'circle',
  areaList: Area[] = [];
/** "Para mim" (só eu vejo) ou "Para todos" — vale para a régua e para as áreas */
const scope: { ruler: 'me' | 'all'; areas: 'me' | 'all' } = { ruler: 'me', areas: 'me' };
/** áreas "Para mim": ficam só neste navegador e nunca vão ao servidor */
let localAreas: Area[] = [];
const allAreas = (): Area[] => [...areaList, ...localAreas];
/** origem do gesto (canto da grade ou centro de um peão); `tok` = peão cuja casa é a origem (não conta como alvo) */
let areaDrag: { p: { x: number; y: number }; tok?: string } | null = null;
type Geom = { len: number; a?: number } | { w: number; h: number };

const cornerAt = (e: PointerLike) => {
  // ponto da grade (cantos das casas) mais próximo do cursor
  const b = board().getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(COLS, Math.round(((e.clientX - b.left) / b.width) * COLS))),
    y: Math.max(0, Math.min(ROWS, Math.round(((e.clientY - b.top) / b.height) * ROWS))),
  };
};
const boardPoint = (e: PointerLike) => {
  // posição do cursor em unidades de casa (com fração)
  const b = board().getBoundingClientRect();
  return { x: ((e.clientX - b.left) / b.width) * COLS, y: ((e.clientY - b.top) / b.height) * ROWS };
};
function areaGeom(shape: AreaShape, p: { x: number; y: number }, e: PointerLike): Geom | null {
  const c = boardPoint(e),
    dx = c.x - p.x,
    dy = c.y - p.y,
    d = Math.hypot(dx, dy);
  if (shape === 'square') {
    const w = Math.round(dx),
      h = Math.round(dy);
    return w && h ? { w, h } : null;
  }
  if (d < 0.5) return null;
  const len = Math.max(1, Math.round(d));
  return shape === 'circle' ? { len } : { len, a: Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12) }; // direção em passos de 15°
}
type DrawArea = Pick<Area, 'shape' | 'x' | 'y' | 'color'> &
  Partial<Pick<Area, 'len' | 'a' | 'w' | 'h' | 'who' | 'ttl'>>;

/** o ponto (px,py), em casas, está dentro da área? */
function inArea(a: DrawArea, px: number, py: number): boolean {
  const dx = px - a.x,
    dy = py - a.y;
  if (a.shape === 'circle') return Math.hypot(dx, dy) <= (a.len ?? 1) + 0.01;
  if (a.shape === 'square') {
    const w = a.w ?? 1,
      h = a.h ?? 1;
    return (
      px >= Math.min(a.x, a.x + w) &&
      px <= Math.max(a.x, a.x + w) &&
      py >= Math.min(a.y, a.y + h) &&
      py <= Math.max(a.y, a.y + h)
    );
  }
  const ang = a.a ?? 0,
    c = Math.cos(ang),
    s = Math.sin(ang),
    u = dx * c + dy * s,
    v = -dx * s + dy * c;
  if (u < 0 || u > (a.len ?? 1) + 0.01) return false;
  return a.shape === 'cone' ? Math.abs(v) <= u / 2 + 0.01 : Math.abs(v) <= 0.51;
}
/** peões cujo centro está na área (quem está na origem não conta: é quem lançou) */
function targetsIn(a: DrawArea, skip?: string): Token[] {
  return S.tokens.filter((t) => {
    if (t.id === skip) return false;
    const sz = t.size || 1,
      cx = t.col + sz / 2,
      cy = t.row + sz / 2;
    if (Math.hypot(cx - a.x, cy - a.y) < 0.05) return false;
    return inArea(a, cx, cy);
  });
}
const casas = (n: number) => `${n} ${n === 1 ? 'casa' : 'casas'} · ${(n * 1.5).toFixed(1).replace('.', ',')} m`;
function areaLabel(a: DrawArea, preview: boolean, skip?: string): string {
  const len = a.len ?? 1;
  const base =
    a.shape === 'circle'
      ? 'raio ' + casas(len)
      : a.shape === 'cone'
        ? 'cone ' + casas(len)
        : a.shape === 'line'
          ? 'linha ' + casas(len)
          : `${Math.abs(a.w ?? 1)}×${Math.abs(a.h ?? 1)} casas`;
  const n = targetsIn(a, skip).length;
  return base + (n ? ` · ${n} ${n === 1 ? 'alvo' : 'alvos'}` : '') + (a.who && !preview ? ' · ' + a.who : '');
}
function labelPos(a: DrawArea): { x: number; y: number } {
  const len = a.len ?? 1;
  let lx: number, ly: number;
  if (a.shape === 'circle') {
    lx = a.x;
    ly = a.y - len - 0.15;
  } else if (a.shape === 'square') {
    lx = a.x + (a.w ?? 1) / 2;
    ly = Math.min(a.y, a.y + (a.h ?? 1)) - 0.15;
  } else {
    const ang = a.a ?? 0;
    lx = a.x + len * Math.cos(ang) * 0.55;
    ly = a.y + len * Math.sin(ang) * 0.55 - 0.6;
  }
  return { x: Math.max(1.5, Math.min(COLS - 1.5, lx)), y: Math.max(0.5, ly) };
}
function areaEl(a: DrawArea, preview = false, skip?: string): SVGGElement {
  const g = document.createElementNS(SVGNS, 'g');
  const mk = (tag: string, at: Record<string, string | number>) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in at) n.setAttribute(k, String(at[k]));
    return n;
  };
  let shapeEl: SVGElement;
  const len = a.len ?? 1;
  if (a.shape === 'circle') shapeEl = mk('circle', { cx: a.x, cy: a.y, r: len });
  else if (a.shape === 'square') {
    const w = a.w ?? 1,
      h = a.h ?? 1;
    shapeEl = mk('rect', {
      x: Math.min(a.x, a.x + w),
      y: Math.min(a.y, a.y + h),
      width: Math.abs(w),
      height: Math.abs(h),
    });
  } else {
    const ang = a.a ?? 0,
      c = Math.cos(ang),
      s = Math.sin(ang);
    let pts: [number, number][];
    if (a.shape === 'cone') {
      const h = len / 2,
        k = Math.hypot(len, h),
        t = Math.atan2(h, len);
      pts = [
        [0, 0],
        [k * Math.cos(t), -k * Math.sin(t)],
        [k * Math.cos(t), k * Math.sin(t)],
      ];
    } else
      pts = [
        [0, -0.5],
        [len, -0.5],
        [len, 0.5],
        [0, 0.5],
      ];
    shapeEl = mk('polygon', { points: pts.map(([u, v]) => `${a.x + u * c - v * s},${a.y + u * s + v * c}`).join(' ') });
  }
  shapeEl.setAttribute('class', 'ashape');
  shapeEl.setAttribute('fill', a.color);
  shapeEl.setAttribute('fill-opacity', String(preview ? 0.2 : 0.3));
  shapeEl.setAttribute('stroke', a.color);
  shapeEl.setAttribute('stroke-width', '2.5');
  shapeEl.setAttribute('vector-effect', 'non-scaling-stroke');
  if (preview) shapeEl.setAttribute('stroke-dasharray', '6 4');
  g.appendChild(shapeEl);
  g.appendChild(mk('circle', { cx: a.x, cy: a.y, r: 0.1, fill: '#fff', stroke: '#000', 'stroke-width': 0.03 }));
  const pos = labelPos(a);
  g.appendChild(mk('rect', { class: 'apill', x: pos.x, y: pos.y - 0.27, width: 1, height: 0.38, rx: 0.19 }));
  const tx = mk('text', { class: 'alabel', x: pos.x, y: pos.y, fill: '#fff', 'font-size': 0.3 });
  g.appendChild(tx);
  setLabel(g, areaLabel(a, preview, skip));
  return g;
}
function setLabel(g: SVGGElement, text: string): void {
  const tx = g.querySelector('.alabel'),
    pill = g.querySelector('.apill');
  if (!tx || !pill) return;
  tx.textContent = text;
  const w = text.length * 0.165 + 0.5,
    x = Number(tx.getAttribute('x'));
  pill.setAttribute('width', String(w));
  pill.setAttribute('x', String(x - w / 2));
}

const areaEls = new Map<string, SVGGElement>();
let previewG: SVGGElement | null = null;
export function setAreas(list: Area[] | undefined): void {
  areaList = list || [];
  renderAreas();
}
/** troca de cena: o que era só meu some */
export function clearLocalAreas(): void {
  localAreas = [];
  renderAreas();
}
/** redesenha as áreas já postas (só os textos mudam quando um peão se move) */
export function refreshAreaLabels(): void {
  allAreas().forEach((a) => {
    const g = areaEls.get(a.id);
    if (g) setLabel(g, areaLabel(a, false));
  });
}
function renderAreas(): void {
  const svg = $('areas'),
    ids = new Set(allAreas().map((a) => a.id));
  for (const [id, g] of areaEls)
    if (!ids.has(id)) {
      g.remove();
      areaEls.delete(id);
    }
  allAreas().forEach((a) => {
    const old = areaEls.get(a.id);
    if (old) {
      setLabel(old, areaLabel(a, false));
      return;
    }
    const g = areaEl(a);
    // aparece com um pequeno "pop"; as temporárias esmaecem no último 1,5 s
    g.style.animation = a.ttl
      ? `areaIn .3s cubic-bezier(.2,1.3,.4,1) both, areaOut 1.5s linear ${Math.max(0, a.ttl - 1.5)}s forwards`
      : 'areaIn .3s cubic-bezier(.2,1.3,.4,1) both';
    svg.insertBefore(g, previewG);
    areaEls.set(a.id, g);
  });
}
function setPreview(extra: (DrawArea & { skip?: string }) | null): void {
  previewG?.remove();
  previewG = null;
  document.querySelectorAll('.token.in-area').forEach((el) => el.classList.remove('in-area'));
  if (!extra) return;
  previewG = areaEl(extra, true, extra.skip);
  $('areas').appendChild(previewG);
  targetsIn(extra, extra.skip).forEach((t) => {
    const el = tokEl(t.id);
    if (el) {
      el.style.setProperty('--ac', extra.color);
      el.classList.add('in-area');
    }
  });
}
const areaColor = () => $<HTMLInputElement>('areaColor').value;
const ttlSecs = () => Number($<HTMLSelectElement>('areaTtl').value) || 0;
function drawAreaPreview(e: PointerLike): void {
  if (!areaDrag) return;
  const g = areaGeom(areaShape, areaDrag.p, e);
  setPreview(
    g ? { shape: areaShape, x: areaDrag.p.x, y: areaDrag.p.y, color: areaColor(), skip: areaDrag.tok, ...g } : null,
  );
}
function commitArea(e: PointerLike): void {
  if (!areaDrag) return;
  const p = areaDrag.p,
    g = areaGeom(areaShape, p, e),
    secs = ttlSecs();
  areaDrag = null;
  setPreview(null);
  if (!g) return;
  if (scope.areas === 'all') {
    send({
      type: 'addArea',
      shape: areaShape,
      x: p.x,
      y: p.y,
      color: areaColor(),
      ttl: secs > 0,
      ...(secs > 0 ? { ttlSec: secs } : {}),
      who: pname(),
      ...g,
    });
    return;
  }
  const a = {
    id: 'L' + Math.random().toString(36).slice(2, 8),
    shape: areaShape,
    x: p.x,
    y: p.y,
    color: areaColor(),
    owner: 'me',
    who: pname(),
    ...g,
    ...(secs > 0 ? { ttl: secs } : {}),
  } as Area;
  localAreas.push(a);
  if (localAreas.length > 40) localAreas.shift();
  renderAreas();
  if (secs > 0)
    setTimeout(() => {
      localAreas = localAreas.filter((x) => x.id !== a.id);
      renderAreas();
    }, secs * 1000);
}
/** área mais recente que contém o ponto (para apagar com o botão direito) */
function areaAt(e: PointerLike): Area | undefined {
  const c = boardPoint(e);
  return allAreas()
    .reverse()
    .find((a) => inArea(a, c.x, c.y));
}
function selectShape(s: AreaShape): void {
  areaShape = s;
  document.querySelectorAll<HTMLElement>('[data-ash]').forEach((x) => x.classList.toggle('on', x.dataset.ash === s));
}

// ---------- imagens ----------
const loadImg = (file: File) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = URL.createObjectURL(file);
  });
async function sceneImage(file: File): Promise<string> {
  const i = await loadImg(file);
  let max = 1920,
    q = 0.85,
    url = '';
  for (let n = 0; n < 10; n++) {
    const s = Math.min(1, max / Math.max(i.width, i.height)),
      c = document.createElement('canvas');
    c.width = Math.round(i.width * s);
    c.height = Math.round(i.height * s);
    c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height);
    url = c.toDataURL('image/jpeg', q);
    if (url.length < 850000) break;
    max *= 0.85;
    q = Math.max(0.5, q - 0.05);
  }
  URL.revokeObjectURL(i.src);
  return url;
}
const pickedFile = (e: Event): File | undefined => {
  const el = e.target as HTMLInputElement,
    f = el.files?.[0];
  el.value = '';
  return f;
};

// ---------- inicialização ----------
export function initTools(): void {
  initTray();
  const brd = board();
  $('mMove').onclick = () => setMode('move');
  $('mRuler').onclick = () => setMode(RT.mode === 'ruler' ? 'move' : 'ruler');
  $('sPortals').onclick = () => setMode(RT.mode === 'portals' ? 'move' : 'portals');
  $('mFog').onclick = () => setMode(RT.mode === 'fog' ? 'move' : 'fog');
  $('mAreas').onclick = () => setMode(RT.mode === 'areas' ? 'move' : 'areas');
  $('fogCover').onclick = () => send({ type: 'fogAll', hidden: true });
  $('fogClear').onclick = () => send({ type: 'fogAll', hidden: false });
  $('gridBtn').onclick = () => brd.classList.toggle('nogrid');
  $('undo').onclick = () => send({ type: 'undo' });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      // Esc cancela primeiro o que está em andamento; só quando não há nada, fecha a gaveta aberta mais recente
      const busy =
        rulerStart !== null ||
        $('menu').classList.contains('open') ||
        RT.sel.size > 0 ||
        RT.mode === 'areas' ||
        RT.mode === 'fog' ||
        RT.mode === 'portals' ||
        !!document.querySelector('.dlg-back, #endModal.open, #importModal.open, #tokenStatModal.open');
      hideRuler();
      hideMenu();
      if (RT.sel.size) {
        RT.sel.clear();
        renderSel();
      }
      if (RT.mode === 'areas' || RT.mode === 'fog' || RT.mode === 'portals') setMode('move');
      if (!busy) closeTopPanel();
    }
    const tag = document.activeElement?.tagName || '';
    if (RT.mode === 'areas' && !/INPUT|TEXTAREA|SELECT/.test(tag) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const s = ({ '1': 'circle', '2': 'cone', '3': 'line', '4': 'square' } as Record<string, AreaShape>)[e.key];
      if (s) selectShape(s);
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA|SELECT/.test(tag)) {
      e.preventDefault();
      send({ type: 'undo' });
    }
  });

  document
    .querySelectorAll<HTMLElement>('[data-ash]')
    .forEach((b) => (b.onclick = () => selectShape(b.dataset.ash as AreaShape)));
  document.querySelectorAll<HTMLElement>('[data-acol]').forEach(
    (b) =>
      (b.onclick = () => {
        $<HTMLInputElement>('areaColor').value = b.dataset.acol as string;
        syncAreaColors();
      }),
  );
  const syncAreaColors = () => {
    const cur = areaColor().toLowerCase();
    document
      .querySelectorAll<HTMLElement>('[data-acol]')
      .forEach((x) => x.classList.toggle('on', (x.dataset.acol || '').toLowerCase() === cur));
    $('areaColorWrap').style.setProperty('--cc', cur);
  };
  $('areaColor').oninput = syncAreaColors;
  syncAreaColors();
  $('areaClear').onclick = () => {
    localAreas = [];
    renderAreas();
    send({ type: 'clearAreas' });
  };
  document.querySelectorAll<HTMLElement>('.tsd-scope').forEach((g) =>
    g.querySelectorAll<HTMLElement>('button').forEach(
      (b) =>
        (b.onclick = () => {
          const k = g.closest('#rulerTools') ? 'ruler' : 'areas';
          scope[k] = b.dataset.scope as 'me' | 'all';
          document
            .querySelectorAll<HTMLElement>(
              k === 'ruler' ? '#rulerTools .tsd-scope button' : '#areaTools .tsd-scope button',
            )
            .forEach((x) => x.classList.toggle('on', x === b));
          if (k === 'ruler') hideRuler();
        }),
    ),
  );
  document.querySelectorAll<HTMLElement>('[data-exit-mode]').forEach((b) => {
    b.onclick = () => setMode('move');
  });

  // ponteiro no tabuleiro: mover peões, mover/zoom do mapa, régua, áreas e névoa
  type Follower = { id: string; el: HTMLElement };
  let drag: {
    el: HTMLElement;
    id: string;
    size: number;
    dx: number;
    dy: number;
    sx: number;
    sy: number;
    group: Follower[];
  } | null = null;
  // seleção por retângulo: começa ao arrastar o fundo (Ctrl/⌘ soma à seleção atual e funciona também com zoom)
  let marq: { x0: number; y0: number; add: boolean; base: Set<string>; box: HTMLElement | null } | null = null;
  let fogPaint: { hidden: boolean; cells: Set<number> } | null = null;
  let pan: { sx: number; sy: number; x0: number; y0: number } | null = null;
  let pingT: ReturnType<typeof setTimeout> | undefined;
  let pingChargeEl: HTMLElement | null = null;
  const clearPingCharge = () => {
    clearTimeout(pingT);
    pingT = undefined;
    if (pingChargeEl) {
      pingChargeEl.remove();
      pingChargeEl = null;
    }
  };
  const startPingCharge = (e: PointerLike) => {
    clearPingCharge();
    const b = board().getBoundingClientRect();
    const fx = (e.clientX - b.left) / b.width;
    const fy = (e.clientY - b.top) / b.height;
    const c = document.createElement('div');
    c.className = 'ping-charge';
    c.style.left = fx * 100 + '%';
    c.style.top = fy * 100 + '%';
    board().appendChild(c);
    pingChargeEl = c;
    const ev = { clientX: e.clientX, clientY: e.clientY };
    pingT = setTimeout(() => {
      clearPingCharge();
      pan = null;
      doPing(ev);
    }, 420);
  };
  const paintFog = (c: Cell) => {
    if (!fogPaint) return;
    const i = c.row * COLS + c.col;
    if (fogPaint.cells.has(i)) return;
    fogPaint.cells.add(i);
    paintFogCell(i, fogPaint.hidden);
  };

  const updateMarquee = (e: PointerLike) => {
    if (!marq || !marq.box) return;
    const b = brd.getBoundingClientRect(),
      k = b.width / brd.offsetWidth;
    const l = Math.min(marq.x0, e.clientX),
      tp = Math.min(marq.y0, e.clientY),
      w = Math.abs(e.clientX - marq.x0),
      h = Math.abs(e.clientY - marq.y0);
    Object.assign(marq.box.style, {
      left: (l - b.left) / k + 'px',
      top: (tp - b.top) / k + 'px',
      width: w / k + 'px',
      height: h / k + 'px',
    });
    const next = new Set(marq.add ? marq.base : []);
    for (const tk of S.tokens) {
      const el = tokEl(tk.id);
      if (!el || !canControl(tk)) continue;
      const r = el.getBoundingClientRect();
      if (r.right >= l && r.left <= l + w && r.bottom >= tp && r.top <= tp + h) next.add(tk.id);
    }
    RT.sel = next;
    renderSel();
  };

  brd.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    hideMenu();
    if (RT.mode === 'move') {
      const el = (e.target as HTMLElement).closest<HTMLElement>('.token');
      if (el) {
        const t = tokOf(el.dataset.id);
        if (!t || !canControl(t)) {
          toast(iconSvg(Lock) + ' Esse personagem é de ' + esc((t && t.ownerName) || 'outro jogador'));
          return;
        }
        if (e.shiftKey || e.ctrlKey || e.metaKey) {
          // alterna o peão na seleção, sem arrastar
          if (RT.sel.has(t.id)) RT.sel.delete(t.id);
          else RT.sel.add(t.id);
          renderSel();
          return;
        }
        if (!RT.sel.has(t.id) && RT.sel.size) {
          RT.sel.clear();
          renderSel();
        }
        const group: Follower[] = [];
        if (RT.sel.has(t.id))
          RT.sel.forEach((id) => {
            const o = tokOf(id),
              oe = tokEl(id);
            if (o && oe && id !== t.id && canControl(o)) group.push({ id, el: oe });
          });
        const r = el.getBoundingClientRect();
        drag = {
          el,
          id: t.id,
          size: t.size || 1,
          dx: e.clientX - r.left,
          dy: e.clientY - r.top,
          sx: e.clientX,
          sy: e.clientY,
          group,
        };
        dragRef.id = t.id;
        el.classList.add('drag');
        group.forEach((f) => f.el.classList.add('drag-follow'));
        el.setPointerCapture(e.pointerId);
      } else {
        if (e.shiftKey) return doPing(e);
        const sx = e.clientX,
          sy = e.clientY,
          add = e.ctrlKey || e.metaKey;
        startPingCharge(e);
        pan = { sx, sy, x0: Z.x, y0: Z.y };
        if (add || Z.z <= 1.001) marq = { x0: sx, y0: sy, add, base: new Set(RT.sel), box: null };
        brd.setPointerCapture(e.pointerId);
      }
    } else if (RT.mode === 'areas') {
      const tokEl_ = (e.target as HTMLElement).closest<HTMLElement>('.token'),
        tk = tokEl_ && tokOf(tokEl_.dataset.id);
      areaDrag = tk
        ? { p: { x: tk.col + (tk.size || 1) / 2, y: tk.row + (tk.size || 1) / 2 }, tok: tk.id }
        : { p: cornerAt(e) }; // sobre um peão, a área sai do centro dele
      brd.setPointerCapture(e.pointerId);
      drawAreaPreview(e);
    } else if (RT.mode === 'portals' && S.master) {
      void portalClick(cellAt(e));
    } else if (RT.mode === 'ruler') {
      rulerStart = cellAt(e);
      drawRuler(rulerStart, rulerStart);
      brd.setPointerCapture(e.pointerId);
    } else if (RT.mode === 'fog' && S.master) {
      const c = cellAt(e);
      fogPaint = { hidden: !RT.fogSet.has(c.row * COLS + c.col), cells: new Set() };
      paintFog(c);
      brd.setPointerCapture(e.pointerId);
    }
  });
  brd.addEventListener('pointermove', (e) => {
    if (drag) {
      const b = brd.getBoundingClientRect(),
        k = b.width / brd.offsetWidth;
      drag.el.style.left = (e.clientX - drag.dx - b.left) / k + 'px';
      drag.el.style.top = (e.clientY - drag.dy - b.top) / k + 'px';
      const mx = (e.clientX - drag.sx) / k,
        my = (e.clientY - drag.sy) / k;
      drag.group.forEach((f) => {
        f.el.style.transform = `translate(${mx}px,${my}px) scale(1.08)`;
      });
    } else if (marq && (marq.box || Math.hypot(e.clientX - marq.x0, e.clientY - marq.y0) > 7)) {
      clearPingCharge();
      pan = null;
      if (!marq.box) {
        marq.box = document.createElement('div');
        marq.box.className = 'marquee';
        brd.appendChild(marq.box);
      }
      updateMarquee(e);
    } else if (pan) {
      const dx = e.clientX - pan.sx,
        dy = e.clientY - pan.sy;
      if (Math.hypot(dx, dy) > 7) clearPingCharge();
      if (Z.z > 1) {
        Z.x = pan.x0 + dx;
        Z.y = pan.y0 + dy;
        applyZ();
        drawMini();
      }
    } else if (RT.mode === 'areas' && areaDrag) drawAreaPreview(e);
    else if (RT.mode === 'ruler' && rulerStart && e.buttons) drawRuler(rulerStart, cellAt(e));
    else if (fogPaint) paintFog(cellAt(e));
  });
  brd.addEventListener('pointerup', (e) => {
    clearPingCharge();
    pan = null;
    if (marq) {
      if (marq.box) {
        marq.box.remove();
      } else if (!marq.add && RT.sel.size) {
        RT.sel.clear();
        renderSel();
      } // clique no fundo limpa a seleção
      marq = null;
    }
    if (drag) {
      const b = brd.getBoundingClientRect(),
        cw = b.width / COLS,
        ch = b.height / ROWS;
      const col = Math.max(0, Math.min(COLS - drag.size, Math.round((e.clientX - drag.dx - b.left) / cw - 0.1)));
      const row = Math.max(0, Math.min(ROWS - drag.size, Math.round((e.clientY - drag.dy - b.top) / ch - 0.1)));
      const t = tokOf(drag.id);
      const moved = [{ t, col: 0, row: 0 }, ...drag.group.map((f) => ({ t: tokOf(f.id), col: 0, row: 0 }))].filter(
        (m) => m.t,
      ) as { t: Token; col: number; row: number }[];
      if (t && drag.group.length) {
        // o grupo anda junto: o deslocamento é limitado para ninguém sair do mapa
        let dc = col - t.col,
          dr = row - t.row;
        for (const m of moved) {
          dc = Math.max(-m.t.col, Math.min(COLS - (m.t.size || 1) - m.t.col, dc));
          dr = Math.max(-m.t.row, Math.min(ROWS - (m.t.size || 1) - m.t.row, dr));
        }
        moved.forEach((m) => {
          m.col = m.t.col + dc;
          m.row = m.t.row + dr;
        });
      } else if (t) {
        moved[0].col = col;
        moved[0].row = row;
      }
      moved.forEach((m) => {
        m.t.col = m.col;
        m.t.row = m.row;
        send({ type: 'moveToken', id: m.t.id, col: m.col, row: m.row });
      });
      drag.el.classList.remove('drag');
      drag.group.forEach((f) => {
        f.el.classList.remove('drag-follow');
        f.el.style.transform = '';
      });
      drag = null;
      dragRef.id = null;
      renderTokens();
      renderRoster();
    }
    if (areaDrag) commitArea(e);
    if (fogPaint) {
      send({ type: 'fog', cells: [...fogPaint.cells], hidden: fogPaint.hidden });
      fogPaint = null;
    }
  });
  brd.addEventListener('pointercancel', () => {
    clearPingCharge();
    pan = null;
    if (marq) {
      marq.box?.remove();
      marq = null;
    }
    if (drag) {
      drag.el.classList.remove('drag');
      drag.group.forEach((f) => {
        f.el.classList.remove('drag-follow');
        f.el.style.transform = '';
      });
      drag = null;
      dragRef.id = null;
      renderTokens();
    }
  });
  brd.addEventListener('contextmenu', (e) => {
    if (RT.mode === 'ruler' && rulerStart) {
      e.preventDefault();
      hideRuler();
      return;
    }
    if (RT.mode === 'areas') {
      // botão direito numa área a apaga (só o autor ou o Mestre)
      e.preventDefault();
      const hit = areaAt(e);
      if (hit) {
        if (hit.owner === 'me') {
          localAreas = localAreas.filter((x) => x.id !== hit.id);
          renderAreas();
        } else send({ type: 'removeArea', id: hit.id });
      } else toast('Clique direito sobre uma área para apagá-la.');
      return;
    }
    const el = (e.target as HTMLElement).closest<HTMLElement>('.token');
    if (!el) return;
    e.preventDefault();
    showMenu(el.dataset.id as string, e.clientX, e.clientY);
  });
  brd.addEventListener('dblclick', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.token'),
      t = el && tokOf(el.dataset.id);
    if (t && RT.mode === 'move' && canControl(t)) renameToken(t.id);
  });

  // imagem do cenário e foto do peão
  $('img').onclick = () => $('file').click();
  $('file').onchange = async (e) => {
    const f = pickedFile(e);
    if (f) send({ type: 'setImage', image: await sceneImage(f) });
  };
  $('noimg').onclick = () => send({ type: 'clearImage' });
  let pickingPhoto = false;
  $('tokPhoto').onclick = (e) => {
    e.stopPropagation();
    pickingPhoto = true;
    $('tokFile').click();
  };
  $('tokFile').addEventListener('cancel', () => {
    pickingPhoto = false;
  });
  $('tokFile').onchange = async (e) => {
    try {
      const f = pickedFile(e);
      if (f) {
        const img = await cropImage(f);
        if (!img) return;
        RT.pendingImg = img;
        $('tokPhoto').classList.add('has-img');
        $('tokPhoto').innerHTML =
          `<span class="tok-photo-preview" style="background-image:url(${RT.pendingImg})"></span>`;
        $('addPop').classList.add('open');
      }
    } finally {
      setTimeout(() => {
        pickingPhoto = false;
      }, 120);
    }
  };
  $('tokFile2').onchange = async (e) => {
    const f = pickedFile(e);
    if (!f || !RT.menuId) return;
    const id = RT.menuId,
      img = await cropImage(f);
    if (img) send({ type: 'editToken', id, img });
  };

  // novo personagem
  const syncIdentityUi = () => {
    const mode = getIdentityMode();
    const playerName = getPlayerAccountName();
    const pBtn = document.getElementById('idModePlayerBtn');
    if (pBtn) pBtn.textContent = playerName ? playerName : 'Meu nome';
    document.querySelectorAll<HTMLElement>('[data-idmode]').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.idmode === mode);
    });
  };
  document.querySelectorAll<HTMLElement>('[data-idmode]').forEach((btn) => {
    btn.onclick = () => {
      setIdentityMode((btn.dataset.idmode === 'player' ? 'player' : 'character') as IdentityMode);
      syncIdentityUi();
    };
  });

  // cor do personagem: paleta + conta-gotas; a prévia mostra a cor e as iniciais do nome
  const colorInput = $<HTMLInputElement>('color');
  const colorWrap = $('colorWrap'),
    colorHex = $('colorHex'),
    colorPrev = $('colorPrev');
  const swatches = [...document.querySelectorAll<HTMLElement>('#colorSwatches .cp-dot')];
  const initials = () => $<HTMLInputElement>('name').value.trim().slice(0, 2).toUpperCase() || '?';
  const syncColorUi = (hex: string) => {
    const h = hex.toLowerCase();
    colorInput.value = h;
    colorHex.textContent = h.toUpperCase();
    colorPrev.style.background = h;
    colorPrev.style.color = isLight(h) ? '#1b1b1f' : '#fff';
    let preset = false;
    swatches.forEach((dot) => {
      const on = (dot.dataset.col || '').toLowerCase() === h;
      preset ||= on;
      dot.classList.toggle('on', on);
      dot.setAttribute('aria-pressed', String(on));
    });
    colorWrap.classList.toggle('on', !preset);
    colorWrap.style.setProperty('--cc', h);
  };
  const isLight = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150;
  };
  swatches.forEach((dot) => {
    dot.onclick = () => {
      if (dot.dataset.col) syncColorUi(dot.dataset.col);
    };
  });
  colorInput.oninput = () => syncColorUi(colorInput.value);
  $('name').addEventListener('input', () => {
    colorPrev.textContent = initials();
  });
  syncColorUi(colorInput.value);
  colorPrev.textContent = initials();
  syncIdentityUi();

  $('toggleAdd').onclick = (e) => {
    syncIdentityUi();
    e.stopPropagation();
    if (!S.master && S.tokens.some((t) => t.owner === S.me)) return toast('Você já possui um personagem nesta sala.');
    $('addPop').classList.toggle('open');
    if ($('addPop').classList.contains('open')) $('name').focus();
  };
  document.addEventListener('click', (e) => {
    if (pickingPhoto || e.target === $('tokFile')) return;
    if (!$('addPop').contains(e.target as Node) && !$('toggleAdd').contains(e.target as Node))
      $('addPop').classList.remove('open');
  });
  $('add').onclick = () => {
    const name = $<HTMLInputElement>('name').value.trim() || 'Herói ' + (S.tokens.length + 1);
    send({
      type: 'addToken',
      name,
      color: $<HTMLInputElement>('color').value,
      img: RT.pendingImg,
      col: 0,
      row: 0,
      hp: parseInt($<HTMLInputElement>('hpIn').value) || undefined,
      pe: parseInt($<HTMLInputElement>('peIn').value) || undefined,
    });
    $<HTMLInputElement>('name').value = '';
    $<HTMLInputElement>('hpIn').value = '';
    $<HTMLInputElement>('peIn').value = '';
    $('colorPrev').textContent = '?';
    RT.pendingImg = null;
    $('tokPhoto').classList.remove('has-img');
    $('tokPhoto').innerHTML = '<span data-lucide="camera"></span>';
    icons();
    $('addPop').classList.remove('open');
    toast('Personagem guardado na bandeja à esquerda. Arraste-o até o mapa quando quiser.');
  };
  $('name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('add').click();
  });
}

/** régua de outra pessoa ("Para todos"): linha e casas tracejadas com o nome de quem mede */
const remoteRulers = new Map<string, { g: SVGGElement; timer: number }>();
export function showRemoteRuler(by: string, who: string, a: Cell | null, c?: Cell): void {
  const old = remoteRulers.get(by);
  if (old) {
    old.g.remove();
    clearTimeout(old.timer);
    remoteRulers.delete(by);
  }
  if (!a || !c) return;
  const g = document.createElementNS(SVGNS, 'g');
  g.setAttribute('class', 'rruler');
  const dx = Math.abs(c.col - a.col),
    dy = Math.abs(c.row - a.row),
    d = Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2);
  g.innerHTML =
    rulerPath(a, c)
      .slice(1)
      .map((p) => `<rect x="${p.col + 0.04}" y="${p.row + 0.04}" width="0.92" height="0.92" class="rcell"/>`)
      .join('') +
    `<line x1="${a.col + 0.5}" y1="${a.row + 0.5}" x2="${c.col + 0.5}" y2="${c.row + 0.5}" class="rl"/><circle cx="${a.col + 0.5}" cy="${a.row + 0.5}" r=".13" class="rd"/><circle cx="${c.col + 0.5}" cy="${c.row + 0.5}" r=".13" class="rd"/>` +
    `<text x="${(a.col + c.col) / 2 + 0.5}" y="${(a.row + c.row) / 2 + 0.28}" class="rt" text-anchor="middle">${esc(who)}: ${d} ${d === 1 ? 'casa' : 'casas'}</text>`;
  $('areas').appendChild(g);
  remoteRulers.set(by, { g, timer: window.setTimeout(() => showRemoteRuler(by, who, null), 4000) }); // some sozinha se o sinal parar
}
