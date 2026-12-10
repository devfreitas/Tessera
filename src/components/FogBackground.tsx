import React, { useEffect, useRef } from 'react';
import './portal.css';

/**
 * Fundo do portal: uma grade de tabuleiro discreta e uma "névoa de guerra" que se abre onde está o cursor,
 * como o Mestre revelando o mapa. Sem cursor (toque, parado ou movimento reduzido) a luz passeia sozinha.
 */
export const FogBackground: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let tx = innerWidth / 2, ty = innerHeight * 0.38, x = tx, y = ty, lastMove = 0, raf = 0;
    const onMove = (e: PointerEvent) => { tx = e.clientX; ty = e.clientY; lastMove = performance.now(); };
    const tick = (t: number) => {
      if (t - lastMove > 2500) {   // piloto automático enquanto ninguém mexe o mouse
        tx = innerWidth * (0.5 + 0.3 * Math.sin(t / 3200));
        ty = innerHeight * (0.4 + 0.2 * Math.sin(t / 2300 + 1));
      }
      x += (tx - x) * 0.08; y += (ty - y) * 0.08;
      el.style.setProperty('--mx', `${x.toFixed(1)}px`);
      el.style.setProperty('--my', `${y.toFixed(1)}px`);
      raf = requestAnimationFrame(tick);
    };
    addEventListener('pointermove', onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => { removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); };
  }, []);

  return (
    <div ref={ref} className="tp-bg" aria-hidden="true">
      <div className="tp-grid" />
      <div className="tp-grid lit" />
      <div className="tp-glow" />
      <div className="tp-vignette" />
    </div>
  );
};
