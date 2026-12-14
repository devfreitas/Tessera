const STORAGE_KEY = 'tessera.portalAudio';

type Listener = (enabled: boolean) => void;
const listeners = new Set<Listener>();

let ctx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let enabled = (() => {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
})();

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!ctx) ctx = new AudioCtor();
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
}

function getNoiseBuffer(ac: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
  const len = Math.floor(ac.sampleRate * 0.25);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuf = buf;
  return buf;
}

export function isPortalAudioEnabled(): boolean {
  return enabled;
}

export function setPortalAudioEnabled(next: boolean): void {
  enabled = next;
  try {
    localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  if (next) {
    ensureContext();
    playStoneClick();
  }
  listeners.forEach(fn => fn(next));
}

export function subscribePortalAudio(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Dispara um pulso de luz dourada no shader de fundo (coordenadas normalizadas 0..1). */
export function emitPortalPulse(xNorm = 0.5, yNorm = 0.5, strength = 1): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('tessera:pulse', { detail: { x: xNorm, y: yNorm, strength } }));
}

/** Toque tátil de pedra/madeira ao acionar botões do portal. */
export function playStoneClick(): void {
  if (!enabled) return;
  const ac = ensureContext();
  if (!ac) return;

  const now = ac.currentTime;

  // Corpo grave curto (toque na madeira/pedra)
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(165, now);
  osc.frequency.exponentialRampToValueAtTime(62, now + 0.055);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.11, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.07);

  // Transiente seco filtrado
  const src = ac.createBufferSource();
  src.buffer = getNoiseBuffer(ac);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1150, now);
  bp.Q.setValueAtTime(2.4, now);

  const ng = ac.createGain();
  ng.gain.setValueAtTime(0.05, now);
  ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

  src.connect(bp);
  bp.connect(ng);
  ng.connect(ac.destination);
  src.start(now);
  src.stop(now + 0.032);
}

/** Estalo seco de dado d20 quicando durante a rolagem. */
export function playDiceTick(step = 0): void {
  if (!enabled) return;
  const ac = ensureContext();
  if (!ac) return;

  const now = ac.currentTime;
  const pitch = 780 + ((step * 97) % 340);

  const src = ac.createBufferSource();
  src.buffer = getNoiseBuffer(ac);

  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(pitch, now);
  bp.Q.setValueAtTime(4.2, now);

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.075, now + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);

  src.connect(bp);
  bp.connect(gain);
  gain.connect(ac.destination);
  src.start(now);
  src.stop(now + 0.04);
}

/** Som final do d20 assentando na mesa (com acorde harmônico em 20 crítico). */
export function playDiceLand(value: number): void {
  if (!enabled) return;
  const ac = ensureContext();
  if (!ac) return;

  const now = ac.currentTime;

  // Impacto na mesa
  const thud = ac.createOscillator();
  const thudGain = ac.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(value === 1 ? 110 : 145, now);
  thud.frequency.exponentialRampToValueAtTime(48, now + 0.11);
  thudGain.gain.setValueAtTime(0.001, now);
  thudGain.gain.linearRampToValueAtTime(0.14, now + 0.005);
  thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  thud.connect(thudGain);
  thudGain.connect(ac.destination);
  thud.start(now);
  thud.stop(now + 0.13);

  if (value === 20) {
    // Acorde dourado (Ré maior aberto)
    const freqs = [587.33, 739.99, 880, 1174.66];
    freqs.forEach((f, idx) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const t0 = now + idx * 0.035;
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.045, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.75);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + 0.78);
    });
  } else if (value === 1) {
    // Nota grave curta para falha crítica
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sawtooth';
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320, now);
    osc.frequency.setValueAtTime(116, now);
    osc.frequency.exponentialRampToValueAtTime(78, now + 0.28);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(lp);
    lp.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }
}
