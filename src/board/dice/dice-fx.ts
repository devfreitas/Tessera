import type { RollEntry } from '../../shared/types';
import { Lock } from 'lucide';
import { iconSvg } from '../../utils/iconSvg';
import { $, esc, wait } from '../dom';
import { logRoll } from './dice-ui';

/** rolagem que veio do servidor; `_logged` evita registrar duas vezes no histórico */
type LocalRoll = RollEntry & { _logged?: boolean };
interface FlatDie {
  sides: number;
  v: number;
  sign: 1 | -1;
  kept: boolean;
}

let actx: AudioContext | undefined;
function clack(): void {
  if (!$<HTMLInputElement>('dsnd').checked) return;
  try {
    actx =
      actx ||
      new (
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      )();
    const n = Math.floor(actx.sampleRate * 0.07),
      buf = actx.createBuffer(1, n, actx.sampleRate),
      ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const src = actx.createBufferSource(),
      g = actx.createGain(),
      f = actx.createBiquadFilter();
    src.buffer = buf;
    g.gain.value = 0.22;
    f.type = 'bandpass';
    f.frequency.value = 1500 + Math.random() * 2000;
    src.connect(f);
    f.connect(g);
    g.connect(actx.destination);
    src.start();
  } catch {}
}
let rollQueue: Promise<void> = Promise.resolve();
export function enqueueRoll(r: LocalRoll): void {
  const animate = $<HTMLInputElement>('danim').checked && !!r.dice;
  rollQueue = rollQueue
    .then(() => (animate ? playRoll(r) : showTotalOnly(r)))
    .catch(() => {
      if (!r._logged) {
        r._logged = true;
        logRoll(r, true);
      }
    });
}

/** sem animação: o resultado aparece grande no centro da tela, na fila das demais rolagens */
async function showTotalOnly(r: LocalRoll): Promise<void> {
  const stage = $('dstage'),
    list = r.dice ? flatDice(r) : [];
  const kept20 = list.filter((d) => d.sides === 20 && d.kept);
  const cls = kept20.length === 1 ? (kept20[0].v === 20 ? 'crit' : kept20[0].v === 1 ? 'fumble' : '') : '';
  const tot = document.createElement('div');
  tot.className = 'dtot center ' + cls;
  tot.innerHTML = `<b>${r.total}</b><small>${r.secret ? iconSvg(Lock) + ' ' : ''}${esc(r.who)} · ${r.label ? esc(r.label) + ' · ' : ''}${esc(r.expr)}</small>${r.detail ? `<small class="dd">${esc(r.detail)}</small>` : ''}`;
  stage.appendChild(tot);
  requestAnimationFrame(() => tot.classList.add('in'));
  r._logged = true;
  logRoll(r, false);
  clack();
  await wait(2200);
  tot.classList.add('out');
  await wait(650);
  tot.remove();
}

function flatDice(r: LocalRoll): FlatDie[] {
  const list: FlatDie[] = [];
  r.dice.forEach((g) =>
    g.rolls.forEach((v, i) => list.push({ sides: g.sides, v, sign: g.sign, kept: g.kept.includes(i) })),
  );
  return list;
}
/** só a animação 3D (three + cannon-es). Sem WebGL, com dados sem 3D (d3, d100…) ou falhando, mostra apenas os números */
async function playRoll(r: LocalRoll): Promise<void> {
  const list = flatDice(r);
  let ok = false;
  try {
    ok = await playRoll3D(r, list);
  } catch (e) {
    console.warn('dados 3D falharam:', e);
  }
  if (!ok) await showTotalOnly(r);
}
/** dados 3D com física (three + cannon-es, carregados só aqui). Devolve false se não der (sem WebGL, dado não suportado…) */
const DICE_3D = new Set([4, 6, 8, 10, 12, 20]);
let lastHit = 0;
async function playRoll3D(r: LocalRoll, list: FlatDie[]): Promise<boolean> {
  if (!list.length || list.some((d) => !DICE_3D.has(d.sides))) return false;
  const stage = $('dstage'),
    shown = list.slice(0, 16),
    H = innerHeight;
  const mod = await import('./dice3d');
  const res = await mod.roll3D({
    host: stage,
    dice: shown,
    onHit: () => {
      const t = performance.now();
      if (t - lastHit > 55) {
        lastHit = t;
        clack();
      }
    },
  });
  await res.done;
  await wait(250);
  const kept20 = list.filter((d) => d.sides === 20 && d.kept);
  const cls = kept20.length === 1 ? (kept20[0].v === 20 ? 'crit' : kept20[0].v === 1 ? 'fumble' : '') : '';
  const tot = document.createElement('div');
  tot.className = 'dtot ' + cls;
  tot.style.top = H * 0.78 + 'px';
  tot.innerHTML = `<b>${r.total}</b><small>${r.secret ? iconSvg(Lock) + ' ' : ''}${esc(r.who)} · ${r.label ? esc(r.label) + ' · ' : ''}${esc(r.expr)}${list.length > 16 ? ' (+' + (list.length - 16) + ' dados)' : ''}</small>${r.detail ? `<small class="dd">${esc(r.detail)}</small>` : ''}`;
  stage.appendChild(tot);
  requestAnimationFrame(() => tot.classList.add('in'));
  r._logged = true;
  logRoll(r, false);
  await wait(2800);
  tot.classList.add('out');
  const cv = stage.querySelector('canvas');
  if (cv) {
    cv.style.transition = 'opacity .6s';
    cv.style.opacity = '0';
  }
  await wait(650);
  res.stop();
  stage.innerHTML = '';
  return true;
}
