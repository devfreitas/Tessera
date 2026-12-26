import React, { useEffect, useRef, useState } from 'react';

type Phase = 'idle' | 'rolling' | 'done';

const MSG = (n: number) =>
  n === 20
    ? 'Crítico. A mesa inteira comemora.'
    : n === 1
      ? 'Falha crítica. O Mestre anota em silêncio.'
      : n >= 15
        ? 'Boa rolagem. Passa na maioria dos testes.'
        : n >= 8
          ? 'Resultado mediano. A aventura segue.'
          : 'Resultado baixo. Hora de gastar inspiração.';

const rand20 = () => 1 + Math.floor(Math.random() * 20);

/** d20 clicável: gira, mostra números passando e assenta num resultado. 20 solta uma chuva de "tesselas". */
export const LuckyDie: React.FC = () => {
  const [phase, setPhase] = useState<Phase>('idle');
  const [value, setValue] = useState<number | null>(null);
  const [burst, setBurst] = useState(0);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const roll = () => {
    if (phase === 'rolling') return;
    const final = rand20();
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPhase('rolling');
    const steps = 10;
    for (let i = 0; i < steps; i++) {
      timers.current.push(window.setTimeout(() => setValue(rand20()), 60 + i * 55 + i * i * 4));
    }
    const end = 60 + steps * 55 + steps * steps * 4 + 120;
    timers.current.push(
      window.setTimeout(() => {
        setValue(final);
        setPhase('done');
        if (final === 20) setBurst((b) => b + 1);
      }, end),
    );
  };

  const cls = `tp-luck-die ${phase} ${phase === 'done' && value === 20 ? 'crit' : ''} ${phase === 'done' && value === 1 ? 'fail' : ''}`;

  return (
    <div className="tp-luck">
      <button
        type="button"
        className={cls}
        onClick={roll}
        aria-label="Rolar um d20"
        aria-busy={phase === 'rolling'}
        aria-live="polite"
      >
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <polygon className="body" points="50,4 92,28 92,72 50,96 8,72 8,28" />
          <polygon className="facet" points="50,18 78,62 22,62" />
          <path className="edges" d="M50 4v14M92 28L78 62M8 28l14 34M92 72L78 62M8 72l14-10M50 96V62" />
          <text x="50" y="52" textAnchor="middle" dominantBaseline="middle" className="num">
            {value ?? '20'}
          </text>
        </svg>
        {burst > 0 && phase === 'done' && value === 20 && (
          <span key={burst} className="tp-burst" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <i
                key={i}
                style={{ '--a': `${(360 / 14) * i}deg`, '--d': `${70 + (i % 3) * 22}px` } as React.CSSProperties}
              />
            ))}
          </span>
        )}
      </button>
      <p className="tp-luck-msg">
        {phase === 'idle' && 'Clique no dado e teste a sua sorte.'}
        {phase === 'rolling' && 'Rolando…'}
        {phase === 'done' && value !== null && (
          <>
            <b>{value}</b> · {MSG(value)}
          </>
        )}
      </p>
      {phase === 'done' && (
        <button type="button" className="tp-link-btn" onClick={roll}>
          Rolar de novo
        </button>
      )}
    </div>
  );
};
