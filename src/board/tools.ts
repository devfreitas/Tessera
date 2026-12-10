import type { Area, AreaShape } from '../shared/types';
import { $, $svg, esc, icons, toast } from './dom';
import { COLS, RT, ROWS, S, canControl, getIdentityMode, getPlayerAccountName, pname, send, setIdentityMode, tokOf, type IdentityMode, type Mode } from './state';
import { Z, applyZ, board, dragRef, paintFogCell, renderRoster, renderTokens } from './view';
import { hideMenu, renameToken, showMenu } from './menu';

type Cell = { col: number; row: number };
type PointerLike = { clientX: number; clientY: number };

// ---------- modos ----------
export function setMode(m: Mode): void {
  RT.mode = m;
  ([['move', 'mMove'], ['ruler', 'mRuler'], ['areas', 'mAreas'], ['fog', 'mFog']] as const).forEach(([k, id]) => $(id).classList.toggle('on', k === m));
  board().classList.toggle('ruler', m === 'ruler'); board().classList.toggle('fog', m === 'fog'); board().classList.toggle('areas', m === 'areas');
  const showAreas = m === 'areas';
  const showFog = m === 'fog';
  $('areaTools').style.display = showAreas ? 'flex' : 'none';
  $('fogTools').style.display = showFog ? 'flex' : 'none';
  document.body.classList.toggle('subdock-open', showAreas || showFog);
  hideRuler();
}

function cellAt(e: PointerLike): Cell {
  const b = board().getBoundingClientRect();
  return {
    col: Math.max(0, Math.min(COLS - 1, Math.floor((e.clientX - b.left) / b.width * COLS))),
    row: Math.max(0, Math.min(ROWS - 1, Math.floor((e.clientY - b.top) / b.height * ROWS))),
  };
}

// ---------- régua ----------
let rulerStart: Cell | null = null;
export const hasRuler = () => rulerStart !== null;
export function hideRuler(): void {
  rulerStart = null;
  $('ruler').style.display = 'none'; $('rlabel').style.display = 'none'; $('rCells').innerHTML = '';
}
function rulerPath(a: Cell, c: Cell): Cell[] {
  const dx = c.col - a.col, dy = c.row - a.row, steps = Math.max(Math.abs(dx), Math.abs(dy));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = steps ? i / steps : 0;
    return { col: Math.round(a.col + dx * t), row: Math.round(a.row + dy * t) };
  });
}
function drawRuler(a: Cell, c: Cell): void {
  const x1 = a.col + .5, y1 = a.row + .5, x2 = c.col + .5, y2 = c.row + .5;
  ['rline', 'rlineBg'].forEach(id => { const el = $svg(id); el.setAttribute('x1', String(x1)); el.setAttribute('y1', String(y1)); el.setAttribute('x2', String(x2)); el.setAttribute('y2', String(y2)); });
  $svg('rStart').setAttribute('cx', String(x1)); $svg('rStart').setAttribute('cy', String(y1));
  $svg('rEnd').setAttribute('cx', String(x2)); $svg('rEnd').setAttribute('cy', String(y2));
  $('rCells').innerHTML = rulerPath(a, c).slice(1).map(p => `<rect x="${p.col + 0.04}" y="${p.row + 0.04}" width="0.92" height="0.92" rx="0.1" fill="rgba(201,167,119,0.22)" stroke="rgba(201,167,119,0.6)" stroke-width="0.03"/>`).join('');
  $('ruler').style.display = 'block';
  // diagonais: 1ª conta 1 casa, 2ª conta 2, e assim por diante
  const dx = Math.abs(c.col - a.col), dy = Math.abs(c.row - a.row);
  const d = Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2);
  const lb = $('rlabel');
  lb.textContent = `${d} ${d === 1 ? 'casa' : 'casas'} · ${(d * 1.5).toFixed(1).replace('.', ',')} m` + (Math.min(dx, dy) > 1 ? ' · diagonal 1-2-1' : '');
  const midX = (a.col + c.col + 1) / 2, midY = (a.row + c.row + 1) / 2;
  lb.style.left = (midX / COLS * 100) + '%'; lb.style.top = (midY / ROWS * 100) + '%';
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
  d.style.left = (m.fx * 100) + '%';
  d.style.top = (m.fy * 100) + '%';
  d.innerHTML = `<span class="ping-ring r1"></span><span class="ping-ring r2"></span><span class="ping-core"></span><span class="ping-tag">${esc(m.who)}</span>`;
  board().appendChild(d);
  setTimeout(() => d.remove(), 2200);
}

// ---------- áreas de efeito ----------
const SVGNS = 'http://www.w3.org/2000/svg';
let areaShape: AreaShape = 'circle', areaList: Area[] = [];
let areaDrag: { p: { x: number; y: number } } | null = null;
type Geom = { len: number; a?: number } | { w: number; h: number };

const cornerAt = (e: PointerLike) => {      // ponto da grade (cantos das casas) mais próximo do cursor
  const b = board().getBoundingClientRect();
  return { x: Math.max(0, Math.min(COLS, Math.round((e.clientX - b.left) / b.width * COLS))), y: Math.max(0, Math.min(ROWS, Math.round((e.clientY - b.top) / b.height * ROWS))) };
};
function areaGeom(shape: AreaShape, p: { x: number; y: number }, e: PointerLike): Geom | null {
  const b = board().getBoundingClientRect(), cx = (e.clientX - b.left) / b.width * COLS, cy = (e.clientY - b.top) / b.height * ROWS;
  const dx = cx - p.x, dy = cy - p.y, d = Math.hypot(dx, dy);
  if (shape === 'square') { const w = Math.round(dx), h = Math.round(dy); return w && h ? { w, h } : null; }
  if (d < .5) return null;
  const len = Math.max(1, Math.round(d));
  return shape === 'circle' ? { len } : { len, a: Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12) };   // direção em passos de 15°
}
type DrawArea = Pick<Area, 'shape' | 'x' | 'y' | 'color'> & Partial<Pick<Area, 'len' | 'a' | 'w' | 'h' | 'who'>>;
function areaEl(a: DrawArea, preview = false): SVGGElement {
  const g = document.createElementNS(SVGNS, 'g');
  const mk = (t: string, at: Record<string, string | number>) => { const n = document.createElementNS(SVGNS, t); for (const k in at) n.setAttribute(k, String(at[k])); return n; };
  const dist = (n: number) => `${n} ${n === 1 ? 'casa' : 'casas'} · ${(n * 1.5).toFixed(1).replace('.', ',')} m`;
  let shapeEl: SVGElement, lx: number, ly: number, txt: string;
  const len = a.len ?? 1;
  if (a.shape === 'circle') { shapeEl = mk('circle', { cx: a.x, cy: a.y, r: len }); lx = a.x; ly = a.y - len - .15; txt = 'raio ' + dist(len); }
  else if (a.shape === 'square') {
    const w = a.w ?? 1, h = a.h ?? 1;
    shapeEl = mk('rect', { x: Math.min(a.x, a.x + w), y: Math.min(a.y, a.y + h), width: Math.abs(w), height: Math.abs(h) });
    lx = a.x + w / 2; ly = Math.min(a.y, a.y + h) - .15; txt = `${Math.abs(w)}×${Math.abs(h)} casas`;
  } else {
    const ang = a.a ?? 0, c = Math.cos(ang), s = Math.sin(ang);
    let pts: [number, number][];
    if (a.shape === 'cone') { const h = len / 2, k = Math.hypot(len, h), t = Math.atan2(h, len); pts = [[0, 0], [k * Math.cos(t), -k * Math.sin(t)], [k * Math.cos(t), k * Math.sin(t)]]; txt = 'cone ' + dist(len); }
    else { pts = [[0, -.5], [len, -.5], [len, .5], [0, .5]]; txt = 'linha ' + dist(len); }
    shapeEl = mk('polygon', { points: pts.map(([u, v]) => `${a.x + u * c - v * s},${a.y + u * s + v * c}`).join(' ') });
    lx = a.x + len * c * .55; ly = a.y + len * s * .55 - .6;
  }
  shapeEl.setAttribute('fill', a.color); shapeEl.setAttribute('fill-opacity', String(preview ? .2 : .3));
  shapeEl.setAttribute('stroke', a.color); shapeEl.setAttribute('stroke-width', '2.5'); shapeEl.setAttribute('vector-effect', 'non-scaling-stroke');
  if (preview) shapeEl.setAttribute('stroke-dasharray', '6 4');
  g.appendChild(shapeEl);
  g.appendChild(mk('circle', { cx: a.x, cy: a.y, r: .1, fill: '#fff', stroke: '#000', 'stroke-width': .03 }));
  const t = mk('text', { x: Math.max(1.5, Math.min(COLS - 1.5, lx)), y: Math.max(.5, ly), fill: '#fff', 'font-size': .3 });
  t.textContent = txt + (a.who && !preview ? ' · ' + a.who : ''); g.appendChild(t);
  return g;
}
export function setAreas(list: Area[] | undefined): void { areaList = list || []; renderAreas(); }
function renderAreas(extra?: DrawArea | null): void {
  const svg = $('areas'); svg.innerHTML = '';
  areaList.forEach(a => svg.appendChild(areaEl(a)));
  if (extra) svg.appendChild(areaEl(extra, true));
}
const areaColor = () => $<HTMLInputElement>('areaColor').value;
function drawAreaPreview(e: PointerLike): void {
  if (!areaDrag) return;
  const g = areaGeom(areaShape, areaDrag.p, e);
  renderAreas(g ? { shape: areaShape, x: areaDrag.p.x, y: areaDrag.p.y, color: areaColor(), ...g } : null);
}
function commitArea(e: PointerLike): void {
  if (!areaDrag) return;
  const p = areaDrag.p, g = areaGeom(areaShape, p, e);
  areaDrag = null; renderAreas();
  if (g) send({ type: 'addArea', shape: areaShape, x: p.x, y: p.y, color: areaColor(), ttl: $<HTMLInputElement>('areaTtl').checked, who: pname(), ...g });
}

// ---------- imagens ----------
const loadImg = (file: File) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
export async function tokenImage(file: File): Promise<string> {
  const i = await loadImg(file), c = document.createElement('canvas'); c.width = c.height = 192;
  const m = Math.min(i.width, i.height);
  c.getContext('2d')!.drawImage(i, (i.width - m) / 2, (i.height - m) / 2, m, m, 0, 0, 192, 192);
  URL.revokeObjectURL(i.src); return c.toDataURL('image/jpeg', 0.85);
}
async function sceneImage(file: File): Promise<string> {
  const i = await loadImg(file); let max = 1920, q = 0.85, url = '';
  for (let n = 0; n < 10; n++) {
    const s = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas');
    c.width = Math.round(i.width * s); c.height = Math.round(i.height * s);
    c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height);
    url = c.toDataURL('image/jpeg', q); if (url.length < 850000) break;
    max *= 0.85; q = Math.max(0.5, q - 0.05);
  }
  URL.revokeObjectURL(i.src); return url;
}
const pickedFile = (e: Event): File | undefined => { const el = e.target as HTMLInputElement, f = el.files?.[0]; el.value = ''; return f; };

// ---------- inicialização ----------
export function initTools(): void {
  const brd = board();
  $('mMove').onclick = () => setMode('move');
  $('mRuler').onclick = () => setMode(RT.mode === 'ruler' ? 'move' : 'ruler');
  $('mFog').onclick = () => setMode(RT.mode === 'fog' ? 'move' : 'fog');
  $('mAreas').onclick = () => setMode(RT.mode === 'areas' ? 'move' : 'areas');
  $('fogCover').onclick = () => send({ type: 'fogAll', hidden: true });
  $('fogClear').onclick = () => send({ type: 'fogAll', hidden: false });
  $('gridBtn').onclick = () => brd.classList.toggle('nogrid');
  $('undo').onclick = () => send({ type: 'undo' });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      hideRuler();
      hideMenu();
      if (RT.mode === 'areas' || RT.mode === 'fog') setMode('move');
    }
    const tag = document.activeElement?.tagName || '';
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA|SELECT/.test(tag)) { e.preventDefault(); send({ type: 'undo' }); }
  });

  document.querySelectorAll<HTMLElement>('[data-ash]').forEach(b => b.onclick = () => {
    areaShape = b.dataset.ash as AreaShape;
    document.querySelectorAll('[data-ash]').forEach(x => x.classList.toggle('on', x === b));
  });
  $('areaClear').onclick = () => send({ type: 'clearAreas' });
  document.querySelectorAll<HTMLElement>('[data-exit-mode]').forEach(b => {
    b.onclick = () => setMode('move');
  });

  // ponteiro no tabuleiro: mover peões, mover/zoom do mapa, régua, áreas e névoa
  let drag: { el: HTMLElement; id: string; size: number; dx: number; dy: number } | null = null;
  let fogPaint: { hidden: boolean; cells: Set<number> } | null = null;
  let pan: { sx: number; sy: number; x0: number; y0: number } | null = null;
  let pingT: ReturnType<typeof setTimeout> | undefined;
  let pingChargeEl: HTMLElement | null = null;
  const clearPingCharge = () => {
    clearTimeout(pingT);
    pingT = undefined;
    if (pingChargeEl) { pingChargeEl.remove(); pingChargeEl = null; }
  };
  const startPingCharge = (e: PointerLike) => {
    clearPingCharge();
    const b = board().getBoundingClientRect();
    const fx = (e.clientX - b.left) / b.width;
    const fy = (e.clientY - b.top) / b.height;
    const c = document.createElement('div');
    c.className = 'ping-charge';
    c.style.left = (fx * 100) + '%';
    c.style.top = (fy * 100) + '%';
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
    const i = c.row * COLS + c.col; if (fogPaint.cells.has(i)) return;
    fogPaint.cells.add(i); paintFogCell(i, fogPaint.hidden);
  };

  brd.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    hideMenu();
    if (RT.mode === 'move') {
      const el = (e.target as HTMLElement).closest<HTMLElement>('.token');
      if (el) {
        const t = tokOf(el.dataset.id);
        if (!t || !canControl(t)) { toast('🔒 Esse personagem é de ' + esc((t && t.ownerName) || 'outro jogador')); return; }
        const r = el.getBoundingClientRect();
        drag = { el, id: t.id, size: t.size || 1, dx: e.clientX - r.left, dy: e.clientY - r.top };
        dragRef.id = t.id;
        el.classList.add('drag'); el.setPointerCapture(e.pointerId);
      } else {
        if (e.shiftKey) return doPing(e);
        const sx = e.clientX, sy = e.clientY;
        startPingCharge(e);
        pan = { sx, sy, x0: Z.x, y0: Z.y };
        brd.setPointerCapture(e.pointerId);
      }
    } else if (RT.mode === 'areas') {
      areaDrag = { p: cornerAt(e) }; brd.setPointerCapture(e.pointerId); drawAreaPreview(e);
    } else if (RT.mode === 'ruler') {
      rulerStart = cellAt(e); drawRuler(rulerStart, rulerStart); brd.setPointerCapture(e.pointerId);
    } else if (RT.mode === 'fog' && S.master) {
      const c = cellAt(e);
      fogPaint = { hidden: !RT.fogSet.has(c.row * COLS + c.col), cells: new Set() };
      paintFog(c); brd.setPointerCapture(e.pointerId);
    }
  });
  brd.addEventListener('pointermove', e => {
    if (drag) {
      const b = brd.getBoundingClientRect(), k = b.width / brd.offsetWidth;
      drag.el.style.left = ((e.clientX - drag.dx - b.left) / k) + 'px'; drag.el.style.top = ((e.clientY - drag.dy - b.top) / k) + 'px';
    } else if (pan) {
      const dx = e.clientX - pan.sx, dy = e.clientY - pan.sy;
      if (Math.hypot(dx, dy) > 7) clearPingCharge();
      if (Z.z > 1) { Z.x = pan.x0 + dx; Z.y = pan.y0 + dy; applyZ(); }
    } else if (RT.mode === 'areas' && areaDrag) drawAreaPreview(e);
    else if (RT.mode === 'ruler' && rulerStart && e.buttons) drawRuler(rulerStart, cellAt(e));
    else if (fogPaint) paintFog(cellAt(e));
  });
  brd.addEventListener('pointerup', e => {
    clearPingCharge(); pan = null;
    if (drag) {
      const b = brd.getBoundingClientRect(), cw = b.width / COLS, ch = b.height / ROWS;
      const col = Math.max(0, Math.min(COLS - drag.size, Math.round((e.clientX - drag.dx - b.left) / cw - 0.1)));
      const row = Math.max(0, Math.min(ROWS - drag.size, Math.round((e.clientY - drag.dy - b.top) / ch - 0.1)));
      const t = tokOf(drag.id);
      if (t) { t.col = col; t.row = row; }
      send({ type: 'moveToken', id: drag.id, col, row });
      drag.el.classList.remove('drag'); drag = null; dragRef.id = null; renderTokens(); renderRoster();
    }
    if (areaDrag) commitArea(e);
    if (fogPaint) { send({ type: 'fog', cells: [...fogPaint.cells], hidden: fogPaint.hidden }); fogPaint = null; }
  });
  brd.addEventListener('pointercancel', () => { clearPingCharge(); pan = null; });
  brd.addEventListener('contextmenu', e => {
    if (RT.mode === 'ruler' && rulerStart) { e.preventDefault(); hideRuler(); return; }
    const el = (e.target as HTMLElement).closest<HTMLElement>('.token');
    if (!el) return;
    e.preventDefault(); showMenu(el.dataset.id as string, e.clientX, e.clientY);
  });
  brd.addEventListener('dblclick', e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.token'), t = el && tokOf(el.dataset.id);
    if (t && RT.mode === 'move' && canControl(t)) renameToken(t.id);
  });

  // imagem do cenário e foto do peão
  $('img').onclick = () => $('file').click();
  $('file').onchange = async e => { const f = pickedFile(e); if (f) send({ type: 'setImage', image: await sceneImage(f) }); };
  $('noimg').onclick = () => send({ type: 'clearImage' });
  let pickingPhoto = false;
  $('tokPhoto').onclick = e => {
    e.stopPropagation();
    pickingPhoto = true;
    $('tokFile').click();
  };
  $('tokFile').addEventListener('cancel', () => { pickingPhoto = false; });
  $('tokFile').onchange = async e => {
    try {
      const f = pickedFile(e);
      if (f) {
        RT.pendingImg = await tokenImage(f);
        $('tokPhoto').classList.add('has-img');
        $('tokPhoto').innerHTML = `<span class="tok-photo-preview" style="background-image:url(${RT.pendingImg})"></span>`;
        $('addPop').classList.add('open');
      }
    } finally {
      setTimeout(() => { pickingPhoto = false; }, 120);
    }
  };
  $('tokFile2').onchange = async e => { const f = pickedFile(e); if (f && RT.menuId) send({ type: 'editToken', id: RT.menuId, img: await tokenImage(f) }); };

  // novo personagem
  const syncIdentityUi = () => {
    const mode = getIdentityMode();
    const playerName = getPlayerAccountName();
    const pBtn = document.getElementById('idModePlayerBtn');
    if (pBtn) pBtn.textContent = playerName ? playerName : 'Meu nome';
    document.querySelectorAll<HTMLElement>('[data-idmode]').forEach(btn => {
      btn.classList.toggle('on', btn.dataset.idmode === mode);
    });
  };
  document.querySelectorAll<HTMLElement>('[data-idmode]').forEach(btn => {
    btn.onclick = () => {
      const next = (btn.dataset.idmode === 'player' ? 'player' : 'character') as IdentityMode;
      setIdentityMode(next);
      syncIdentityUi();

  const colorInput = $<HTMLInputElement>('color');
  const colorWrap = document.getElementById('colorWrap');
  const syncColorUi = (hex: string) => {
    colorInput.value = hex.toLowerCase();
    if (colorWrap) colorWrap.style.background = hex;
    document.querySelectorAll<HTMLElement>('#colorSwatches .cp-dot').forEach(dot => {
      dot.classList.toggle('on', (dot.dataset.col || '').toLowerCase() === hex.toLowerCase());
    });
  };
  document.querySelectorAll<HTMLElement>('#colorSwatches .cp-dot').forEach(dot => {
    dot.onclick = () => { if (dot.dataset.col) syncColorUi(dot.dataset.col); };
  });
  colorInput.oninput = () => syncColorUi(colorInput.value);
    };
  });
  syncIdentityUi();

  $('toggleAdd').onclick = e => {
    syncIdentityUi();
    e.stopPropagation();
    if (!S.master && S.tokens.some(t => t.owner === S.me)) return toast('Você já possui um personagem nesta sala.');
    $('addPop').classList.toggle('open');
    if ($('addPop').classList.contains('open')) $('name').focus();
  };
  document.addEventListener('click', e => {
    if (pickingPhoto || e.target === $('tokFile')) return;
    if (!$('addPop').contains(e.target as Node) && !$('toggleAdd').contains(e.target as Node)) $('addPop').classList.remove('open');
  });
  $('add').onclick = () => {
    const name = $<HTMLInputElement>('name').value.trim() || 'Herói ' + (S.tokens.length + 1);
    send({ type: 'addToken', name, color: $<HTMLInputElement>('color').value, img: RT.pendingImg, col: 0, row: 0,
      hp: parseInt($<HTMLInputElement>('hpIn').value) || undefined, pe: parseInt($<HTMLInputElement>('peIn').value) || undefined });
    $<HTMLInputElement>('name').value = ''; $<HTMLInputElement>('hpIn').value = ''; $<HTMLInputElement>('peIn').value = '';
    RT.pendingImg = null; $('tokPhoto').classList.remove('has-img'); $('tokPhoto').innerHTML = '<span data-lucide="camera"></span>'; icons();
    $('addPop').classList.remove('open');
  };
  $('name').addEventListener('keydown', e => { if (e.key === 'Enter') $('add').click(); });
}
