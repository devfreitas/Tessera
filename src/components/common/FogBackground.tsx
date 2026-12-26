import React, { useEffect, useRef } from 'react';
import { DUNGEON_TILE } from './dungeonMap';

interface Dust {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  a: number;
  ph: number;
  gem: boolean;
}

/**
 * Fundo do portal: uma planta de masmorra em linhas finas, quase invisível, que a luz do cursor revela
 * (como o Mestre abrindo a névoa), com poeira dourada e pequenas tesselas subindo devagar.
 * Sem cursor (toque ou parado) a luz passeia sozinha.
 */
export const FogBackground: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = ref.current;
    const cv = canvasRef.current;
    if (!el || !cv) return;
    const ctx = cv.getContext('2d');
    let w = 0,
      h = 0,
      dpr = 1;
    let dust: Dust[] = [];
    const spawn = (anywhere: boolean): Dust => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 10,
      r: 0.6 + Math.random() * 1.8,
      vy: 6 + Math.random() * 16,
      vx: (Math.random() - 0.5) * 6,
      a: 0.15 + Math.random() * 0.45,
      ph: Math.random() * 6.28,
      gem: Math.random() < 0.16,
    });
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth;
      h = innerHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(70, Math.max(24, (w * h) / 24000)));
      dust = Array.from({ length: n }, () => spawn(true));
    };
    const draw = (t: number, dt: number) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      for (const p of dust) {
        p.y -= p.vy * dt;
        p.x += (p.vx + Math.sin(t / 1800 + p.ph) * 4) * dt;
        if (p.y < -10 || p.x < -10 || p.x > w + 10) Object.assign(p, spawn(false));
        const edge = Math.min(1, Math.max(0, Math.min(p.y, h - p.y) / 120)); // some nas bordas
        ctx.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(t / 900 + p.ph)) * (0.4 + 0.6 * edge);
        ctx.fillStyle = p.gem ? '#F0D79C' : '#C5A36A';
        if (p.gem) {
          const s = p.r * 2.4;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-s / 2, -s / 2, s, s);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, 6.2832);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    resize();
    addEventListener('resize', resize);
    let shown = '';
    let tx = innerWidth / 2,
      ty = innerHeight * 0.38,
      x = tx,
      y = ty,
      lastMove = 0,
      raf = 0,
      prev = performance.now();
    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      lastMove = performance.now();
    };
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - prev) / 1000);
      prev = t;
      if (t - lastMove > 2500) {
        tx = innerWidth * (0.5 + 0.3 * Math.sin(t / 3200));
        ty = innerHeight * (0.4 + 0.2 * Math.sin(t / 2300 + 1));
      }
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      // só repinta a máscara quando a luz de fato andou
      const at = `${Math.round(x)} ${Math.round(y)}`;
      if (at !== shown) {
        shown = at;
        el.style.setProperty('--mx', `${Math.round(x)}px`);
        el.style.setProperty('--my', `${Math.round(y)}px`);
      }
      draw(t, dt);
      raf = requestAnimationFrame(tick);
    };
    addEventListener('pointermove', onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('resize', resize);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="tp-bg"
      aria-hidden="true"
      style={
        {
          '--dungeon': DUNGEON_TILE.url,
          '--tile-w': `${DUNGEON_TILE.w}px`,
          '--tile-h': `${DUNGEON_TILE.h}px`,
        } as React.CSSProperties
      }
    >
      <div className="tp-grid" />
      <div className="tp-grid lit" />
      <canvas ref={canvasRef} className="tp-dust" />
      <div className="tp-glow" />
      <div className="tp-vignette" />
    </div>
  );
};
