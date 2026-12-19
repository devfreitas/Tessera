import type { RollEntry } from '../shared/types';
import { $, esc, wait } from './dom';
import { logRoll } from './dice-ui';

/** rolagem que veio do servidor; `_logged` evita registrar duas vezes no histórico */
type LocalRoll = RollEntry & { _logged?: boolean };
interface FlatDie { sides: number; v: number; sign: 1 | -1; kept: boolean }
/** medidas de cada vídeo: cor do fundo (key), centro do dado, centro da face de cima, instante em que assenta, tamanho do número */
interface DieVideo { key: [number, number, number]; cx: number; cy: number; fx: number; fy: number; settle: number; fs: number }
interface GlCtx { gl: WebGLRenderingContext; cv: HTMLCanvasElement; U: Record<string, WebGLUniformLocation | null> }

const SHAPES: Record<number, string> = {
  4: '<polygon points="50,6 95,90 5,90"/>', 6: '<rect x="12" y="12" width="76" height="76" rx="12"/>',
  8: '<polygon points="50,3 94,50 50,97 6,50"/><path class="inner" d="M6 50H94"/>',
  10: '<polygon points="50,3 93,38 50,97 7,38"/><path class="inner" d="M7 38H93M50 3V97"/>',
  12: '<polygon points="50,4 96,38 79,93 21,93 4,38"/>',
  20: '<polygon points="50,3 93,27 93,73 50,97 7,73 7,27"/><path class="inner" d="M50 3L93 73H7ZM50 97L7 27H93Z"/>'
};
function dieEl(sides: number, sign: number): HTMLDivElement {
  const d = document.createElement('div'); d.className = 'die' + (sign < 0 ? ' neg' : '');
  const shape = SHAPES[sides] || '<circle class="sh" cx="50" cy="50" r="44"/>';
  d.innerHTML = `<svg viewBox="0 0 100 100">${shape}<text x="50" y="${sides === 4 ? 64 : 52}" font-size="${sides >= 100 ? 26 : 34}">?</text></svg>`;
  return d;
}
let actx: AudioContext | undefined;
function clack(): void {
  if (!$<HTMLInputElement>('dsnd').checked) return;
  try {
    actx = actx || new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const n = Math.floor(actx.sampleRate * 0.07), buf = actx.createBuffer(1, n, actx.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const src = actx.createBufferSource(), g = actx.createGain(), f = actx.createBiquadFilter();
    src.buffer = buf; g.gain.value = 0.22; f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 2000;
    src.connect(f); f.connect(g); g.connect(actx.destination); src.start();
  } catch {}
}
let rollQueue: Promise<void> = Promise.resolve();
export function enqueueRoll(r: LocalRoll): void {
  const animate = $<HTMLInputElement>('danim').checked && !!r.dice;
  rollQueue = rollQueue.then(() => animate ? playRoll(r) : showTotalOnly(r)).catch(() => { if (!r._logged) { r._logged = true; logRoll(r, true); } });
}

/** sem animação: o resultado aparece grande no centro da tela, na fila das demais rolagens */
async function showTotalOnly(r: LocalRoll): Promise<void> {
  const stage = $('dstage'), list = r.dice ? flatDice(r) : [];
  const kept20 = list.filter(d => d.sides === 20 && d.kept);
  const cls = kept20.length === 1 ? (kept20[0].v === 20 ? 'crit' : kept20[0].v === 1 ? 'fumble' : '') : '';
  const tot = document.createElement('div'); tot.className = 'dtot center ' + cls;
  tot.innerHTML = `<b>${r.total}</b><small>${r.secret ? '🔒 ' : ''}${esc(r.who)} · ${r.label ? esc(r.label) + ' · ' : ''}${esc(r.expr)}</small>${r.detail ? `<small class="dd">${esc(r.detail)}</small>` : ''}`;
  stage.appendChild(tot); requestAnimationFrame(() => tot.classList.add('in'));
  r._logged = true; logRoll(r, false);
  clack();
  await wait(2200);
  tot.classList.add('out');
  await wait(650);
  tot.remove();
}

// ===== dados em vídeo (chroma key por WebGL) =====
// Medido nos vídeos: cor do fundo verde (key), centro do dado (cx,cy), centro da face de cima (fx,fy),
// segundo em que o dado assenta (settle) e tamanho do número (fs, fração da largura do vídeo).
const DV: Record<number, DieVideo> = {
  4:  { key: [15, 209, 26],  cx: .5000, cy: .5389, fx: .5016, fy: .5083, settle: 1.67, fs: .069 },
  6:  { key: [22, 198, 33],  cx: .4984, cy: .5111, fx: .5000, fy: .5056, settle: 1.42, fs: .094 },
  8:  { key: [67, 207, 62],  cx: .4969, cy: .4917, fx: .4969, fy: .4694, settle: 1.46, fs: .056 },
  10: { key: [24, 207, 32],  cx: .5000, cy: .5111, fx: .5000, fy: .4944, settle: 1.46, fs: .084 },
  12: { key: [74, 215, 79],  cx: .5000, cy: .5194, fx: .5000, fy: .5139, settle: 1.54, fs: .058 },
  20: { key: [47, 215, 67],  cx: .5000, cy: .5194, fx: .5000, fy: .5222, settle: 1.58, fs: .063 }
};
const VW = 640, VH = 360, KEY_TH = [0.10, 0.22];     // tamanho do vídeo e limiares do chroma key
const videoUrls: Record<number, Promise<string>> = {};                                  // baixa cada vídeo uma vez e reaproveita (início instantâneo)
function videoUrl(n: number): Promise<string> {
  if (!videoUrls[n]) videoUrls[n] = fetch(`dados/d${n}.mp4`).then(r => { if (!r.ok) throw new Error('vídeo indisponível'); return r.blob(); }).then(b => URL.createObjectURL(b)).catch(() => `dados/d${n}.mp4`);
  return videoUrls[n];
}
let GLR: GlCtx | false | null = null;
function glInit(): GlCtx | null {
  if (GLR !== null) return GLR || null;
  try {
    const cv = $<HTMLCanvasElement>('dgl'), gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { GLR = false; return null; }
    const mk = (type: number, src: string) => { const sh = gl.createShader(type)!; gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader'); return sh; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, mk(gl.VERTEX_SHADER, `
      attribute vec2 a; uniform vec2 u_res, u_center, u_size, u_pivot; uniform float u_rot, u_flip; varying vec2 v_uv;
      void main() {
        vec2 p = (a - u_pivot) * u_size; p.x *= u_flip;
        float c = cos(u_rot), s = sin(u_rot); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + u_center;
        gl_Position = vec4(p.x / u_res.x * 2.0 - 1.0, 1.0 - p.y / u_res.y * 2.0, 0.0, 1.0); v_uv = a;
      }`));
    gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, `
      precision mediump float; uniform sampler2D t; uniform vec3 u_key; uniform vec2 u_th; uniform float u_dim, u_neg; varying vec2 v_uv;
      vec2 cc(vec3 c) { float y = dot(c, vec3(.299, .587, .114)); return vec2((c.b - y) * .565, (c.r - y) * .713); }
      void main() {
        vec3 p = texture2D(t, v_uv).rgb;
        float a = smoothstep(u_th.x, u_th.y, distance(cc(p), cc(u_key)));   // distância de croma até o verde do fundo
        vec3 c = p;
        if (a > 0.02 && a < 0.98) c = clamp((p - (1.0 - a) * u_key) / max(a, 0.05), 0.0, 1.0);   // bordas: remove o verde misturado
        c.g = min(c.g, max(c.r * 0.86, c.b));                                                  // reflexo verde do cenário: neutraliza no dado todo
        vec2 e = min(v_uv, 1.0 - v_uv); a *= smoothstep(0.0, 0.05, e.x) * smoothstep(0.0, 0.05, e.y);                              // suaviza a borda do quadro
        c = mix(c, vec3(dot(c, vec3(.33))), u_dim * 0.9);
        c = mix(c, c * vec3(.75, .55, 1.3), u_neg);
        float al = a * (1.0 - u_dim * 0.65);
        gl_FragColor = vec4(c * al, al);
      }`));
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'programa');
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const U: Record<string, WebGLUniformLocation | null> = {}; ['u_res', 'u_center', 'u_size', 'u_pivot', 'u_rot', 'u_flip', 'u_key', 'u_th', 'u_dim', 'u_neg'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); GLR = false; });
    GLR = { gl, cv, U };
  } catch (e) { console.warn('WebGL indisponível, usando dados SVG:', e); GLR = false; }
  return GLR || null;
}
// layout comum: n dados centralizados em linhas
function diceLayout(n: number) {
  const W = innerWidth, H = innerHeight;
  const s = n <= 1 ? 1 : n <= 2 ? .9 : n <= 4 ? .75 : n <= 8 ? .62 : .5, spacing = 165 * s;
  const perRow = Math.max(1, Math.min(8, Math.floor((W - 40) / spacing))), rows = Math.ceil(n / perRow);
  const half = (rows - 1) * spacing * 0.85 / 2;                       // meia altura do bloco de dados
  const y0 = Math.max(100 * s + half + 8, Math.min(H * 0.40, H - 140 - 100 * s - half));   // sobe o bloco se o painel do total não couber embaixo
  const pos = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / perRow), inRow = Math.min(perRow, n - row * perRow);
    return { x: W / 2 + (i % perRow - (inRow - 1) / 2) * spacing, y: y0 + (row - (rows - 1) / 2) * spacing * 0.85 };
  });
  return { W, H, s, spacing, rows, pos };
}
function flatDice(r: LocalRoll): FlatDie[] {
  const list: FlatDie[] = [];
  r.dice.forEach(g => g.rolls.forEach((v, i) => list.push({ sides: g.sides, v, sign: g.sign, kept: g.kept.includes(i) })));
  return list;
}
async function playRoll(r: LocalRoll): Promise<void> {
  const list = flatDice(r);
  let ok = false;
  try { ok = await playRoll3D(r, list); } catch (e) { console.warn('dados 3D falharam:', e); }
  if (!ok) try { ok = await playRollVideo(r, list); } catch (e) { console.warn('animação em vídeo falhou:', e); }
  if (!ok) await playRollSvg(r);
}
/** dados 3D com física (three + cannon-es, carregados só aqui). Devolve false se não der (sem WebGL, dado não suportado…) */
const DICE_3D = new Set([4, 6, 8, 10, 12, 20]);
let lastHit = 0;
async function playRoll3D(r: LocalRoll, list: FlatDie[]): Promise<boolean> {
  if (!list.length || list.some(d => !DICE_3D.has(d.sides))) return false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const stage = $('dstage'), shown = list.slice(0, 16), H = innerHeight;
  const mod = await import('./dice3d');
  const res = await mod.roll3D({ host: stage, dice: shown, onHit: () => { const t = performance.now(); if (t - lastHit > 55) { lastHit = t; clack(); } } });
  await res.done;
  await wait(250);
  const kept20 = list.filter(d => d.sides === 20 && d.kept);
  const cls = kept20.length === 1 ? (kept20[0].v === 20 ? 'crit' : kept20[0].v === 1 ? 'fumble' : '') : '';
  const tot = document.createElement('div'); tot.className = 'dtot ' + cls; tot.style.top = (H * 0.78) + 'px';
  tot.innerHTML = `<b>${r.total}</b><small>${r.secret ? '🔒 ' : ''}${esc(r.who)} · ${r.label ? esc(r.label) + ' · ' : ''}${esc(r.expr)}${list.length > 16 ? ' (+' + (list.length - 16) + ' dados)' : ''}</small>${r.detail ? `<small class="dd">${esc(r.detail)}</small>` : ''}`;
  stage.appendChild(tot); requestAnimationFrame(() => tot.classList.add('in'));
  r._logged = true; logRoll(r, false);
  await wait(2800);
  tot.classList.add('out');
  const cv = stage.querySelector('canvas'); if (cv) { cv.style.transition = 'opacity .6s'; cv.style.opacity = '0'; }
  await wait(650);
  res.stop(); stage.innerHTML = '';
  return true;
}
async function playRollVideo(r: LocalRoll, list: FlatDie[]): Promise<boolean> {
  if (!list.length || list.some(d => !DV[d.sides])) return false;       // d3, d100 etc.: usa a animação SVG
  const g = glInit(); if (!g) return false;
  const { gl, cv, U } = g, shown = list.slice(0, 16), n = shown.length, L = diceLayout(n), dpr = Math.min(2, devicePixelRatio || 1);
  const stage = $('dstage'), soundOn = $<HTMLInputElement>('dsnd').checked;
  // prepara um <video> por dado e espera todos ficarem prontos
  const dice = shown.map((d, i) => {
    const cfg = DV[d.sides], v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); v.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    document.body.appendChild(v);
    return { d, cfg, v, i, tex: null as WebGLTexture | null, started: false, revealed: false, lastT: -1, t0: 0,
             rot: (Math.random() - .5) * 0.5, flip: Math.random() < .5 ? -1 : 1 };
  });
  const cleanup = () => { dice.forEach(o => { try { o.v.pause(); o.v.removeAttribute('src'); o.v.load(); } catch {} o.v.remove(); if (o.tex) gl.deleteTexture(o.tex); }); cv.style.display = 'none'; stage.innerHTML = ''; };
  try {
    await Promise.all(dice.map(async o => {
      o.v.src = await videoUrl(o.d.sides);
      await new Promise<void>((res, rej) => {
        if (o.v.readyState >= 3) return res();
        o.v.addEventListener('canplay', () => res(), { once: true }); o.v.addEventListener('error', () => rej(new Error('vídeo')), { once: true });
        setTimeout(() => rej(new Error('tempo esgotado')), 5000); o.v.load();
      });
    }));
  } catch (e) { cleanup(); return false; }                              // nada foi mostrado ainda: cai para SVG

  cv.width = Math.round(L.W * dpr); cv.height = Math.round(L.H * dpr); cv.style.display = 'block';
  gl.viewport(0, 0, cv.width, cv.height);
  dice.forEach(o => {
    o.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, o.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  });

  // revela o número no instante em que o dado assenta
  const revealed = () => dice.every(o => o.revealed);
  let finish: () => void = () => {}; const allRevealed = new Promise<void>(res => { finish = res; });
  function reveal(o: (typeof dice)[number]): void {
    o.revealed = true;
    const sc = L.s, c = Math.cos(o.rot), sn = Math.sin(o.rot);
    const ox = (o.cfg.fx - o.cfg.cx) * VW * sc * o.flip, oy = (o.cfg.fy - o.cfg.cy) * VH * sc;          // deslocamento da face em relação ao centro do dado
    const px = L.pos[o.i].x + ox * c - oy * sn, py = L.pos[o.i].y + ox * sn + oy * c;
    const el = document.createElement('div'); el.className = 'dnum';
    const kept20 = o.d.sides === 20 && o.d.kept;
    if (!o.d.kept) el.classList.add('drop'); else if (kept20 && o.d.v === 20) el.classList.add('crit'); else if (kept20 && o.d.v === 1) el.classList.add('fumble');
    el.style.left = px + 'px'; el.style.top = py + 'px'; el.style.fontSize = Math.round(o.cfg.fs * VW * sc) + 'px'; el.style.transform = `translate(-50%,-50%) rotate(${o.rot}rad)`; el.textContent = String(o.d.v);
    stage.appendChild(el);
    if (revealed()) finish();
  }
  let done = false;
  function frame() {
    if (done) return;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.u_res, L.W, L.H); gl.uniform2f(U.u_th, KEY_TH[0], KEY_TH[1]);
    const now = performance.now();
    dice.forEach(o => {
      if (!o.started || o.v.readyState < 2) return;
      gl.bindTexture(gl.TEXTURE_2D, o.tex);
      if (o.v.currentTime !== o.lastT) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o.v); o.lastT = o.v.currentTime; }
      if (o.lastT <= 0) return;                                            // ainda no 1º quadro: não desenha
      gl.uniform3f(U.u_key, o.cfg.key[0] / 255, o.cfg.key[1] / 255, o.cfg.key[2] / 255);
      gl.uniform2f(U.u_center, L.pos[o.i].x, L.pos[o.i].y); gl.uniform2f(U.u_size, VW * L.s, VH * L.s); gl.uniform2f(U.u_pivot, o.cfg.cx, o.cfg.cy);
      gl.uniform1f(U.u_rot, o.rot); gl.uniform1f(U.u_flip, o.flip);
      gl.uniform1f(U.u_dim, o.revealed && !o.d.kept ? 1 : 0); gl.uniform1f(U.u_neg, o.d.sign < 0 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (!o.revealed && (o.v.currentTime >= o.cfg.settle || now - o.t0 > o.cfg.settle * 1000 + 800)) reveal(o);   // plano B: relógio, se o vídeo travar
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // dispara os vídeos (com som do próprio vídeo; só os 3 primeiros ficam audíveis para não virar barulheira)
  const audible = Math.min(3, n);
  dice.forEach(o => setTimeout(() => {
    o.v.currentTime = 0; o.t0 = performance.now(); o.started = true;
    o.v.muted = !soundOn || o.i >= audible; o.v.volume = 1 / Math.sqrt(audible);
    const pr = o.v.play(); if (pr && pr.catch) pr.catch(() => { o.v.muted = true; o.v.play().catch(() => {}); });   // sem permissão de som: toca mudo
  }, o.i * 90));
  const guard = setTimeout(() => dice.forEach(o => { if (!o.revealed) reveal(o); }), 6500);    // nunca deixa a rolagem pendurada
  await allRevealed; clearTimeout(guard);

  // total
  await wait(280);
  const kept20 = list.filter(d => d.sides === 20 && d.kept);
  const cls = kept20.length === 1 ? (kept20[0].v === 20 ? 'crit' : kept20[0].v === 1 ? 'fumble' : '') : '';
  const lastY = Math.max(...L.pos.map(p => p.y)), top = lastY + 100 * L.s + 18;       // logo abaixo do último dado, sem cobrir nenhum
  const tot = document.createElement('div'); tot.className = 'dtot ' + cls; tot.style.top = top + 'px';
  tot.innerHTML = `<b>${r.total}</b><small>${esc(r.who)} · ${r.label ? esc(r.label) + ' · ' : ''}${esc(r.expr)}${list.length > 16 ? ' (+' + (list.length - 16) + ' dados)' : ''}</small>`;
  stage.appendChild(tot); requestAnimationFrame(() => tot.classList.add('in'));
  r._logged = true; logRoll(r, false);
  await wait(2600);
  tot.classList.add('out'); cv.style.transition = 'opacity .6s'; cv.style.opacity = '0'; stage.querySelectorAll<HTMLElement>('.dnum').forEach(e => { e.style.transition = 'opacity .6s'; e.style.opacity = '0'; });
  await wait(650);
  done = true; cv.style.transition = ''; cv.style.opacity = '1'; cleanup();
  return true;
}

async function playRollSvg(r: LocalRoll): Promise<void> {
  const stage = $('dstage'), W = innerWidth, H = innerHeight, DUR = 1300;
  const list = flatDice(r);
  const shown = list.slice(0, 16), perRow = Math.min(8, shown.length), rows = Math.ceil(shown.length / perRow);
  const els: HTMLElement[] = [];
  shown.forEach((d, i) => {
    const el = dieEl(d.sides, d.sign); stage.appendChild(el); els.push(el);
    const row = Math.floor(i / perRow), inRow = Math.min(perRow, shown.length - row * perRow);
    const ex = W / 2 + (i % perRow - (inRow - 1) / 2) * 86 - 36, ey = H * 0.38 + (row - (rows - 1) / 2) * 90 - 36;
    const side = Math.random() < .5 ? -1 : 1, sx = ex + side * (W * 0.4 + Math.random() * 120), sy = ey - 260 - Math.random() * 120;
    const turns = (side > 0 ? -1 : 1) * Math.round((540 + Math.random() * 360) / 360) * 360, fin = (Math.random() * 24 - 12);
    const tf = (x: number, y: number, rot: number, sc: number) => `translate(${x}px,${y}px) rotate(${rot}deg) scale(${sc})`;
    const delay = i * 70;
    el.style.transform = tf(sx, sy, 0, .5); el.style.opacity = '0';
    el.animate([
      { transform: tf(sx, sy, 0, .5), opacity: 1, offset: 0 },
      { transform: tf(ex, ey + 14, turns * .85, 1.12), opacity: 1, offset: .55 },
      { transform: tf(ex + side * -10, ey - 34, turns * .93, 1.05), opacity: 1, offset: .72 },
      { transform: tf(ex, ey + 4, turns * .98, 1), opacity: 1, offset: .86 },
      { transform: tf(ex, ey, turns + fin, 1), opacity: 1, offset: 1 }
    ], { duration: DUR, delay, easing: 'cubic-bezier(.25,.6,.4,1)', fill: 'both' });
    // números piscando até assentar
    const txt = el.querySelector('text')!, t0 = performance.now() + delay;
    const iv = setInterval(() => { if (performance.now() >= t0) txt.textContent = String(1 + Math.floor(Math.random() * Math.min(d.sides, 100))); }, 65);
    [.55, .72, .86].forEach(f => setTimeout(clack, delay + DUR * f + Math.random() * 40));
    setTimeout(() => {
      clearInterval(iv); txt.textContent = String(d.v);
      if (!d.kept) el.classList.add('drop');
      else if (d.sides === 20 && d.v === 20) el.classList.add('crit');
      else if (d.sides === 20 && d.v === 1) el.classList.add('fumble');
    }, delay + DUR);
  });
  await wait((shown.length - 1) * 70 + DUR + 150);
  const kept20 = list.filter(d => d.sides === 20 && d.kept);
  const cls = kept20.length === 1 ? (kept20[0].v === 20 ? 'crit' : kept20[0].v === 1 ? 'fumble' : '') : '';
  const tot = document.createElement('div'); tot.className = 'dtot ' + cls; tot.style.top = (H * 0.38 + rows * 50 + 40) + 'px';
  tot.innerHTML = `<b>${r.total}</b><small>${esc(r.who)} · ${r.label ? esc(r.label) + ' · ' : ''}${esc(r.expr)}${list.length > 16 ? ' (+' + (list.length - 16) + ' dados)' : ''}</small>`;
  stage.appendChild(tot); requestAnimationFrame(() => tot.classList.add('in'));
  r._logged = true; logRoll(r, false);
  await wait(2600);
  tot.classList.add('out'); els.forEach(e => { e.style.transition = 'opacity .6s'; e.style.opacity = '0'; });
  await wait(650); stage.innerHTML = '';
}

