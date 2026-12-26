import React, { useEffect, useState } from 'react';

/** evento disparado pela mesa quando o estado inicial e as configurações chegaram */
export const BOARD_READY_EVENT = 'tessera:board-ready';
const MIN_MS = 1100;

/** Cobre a mesa enquanto ela carrega e depois se abre como duas portas, para nada aparecer solto. */
export const BoardOpening: React.FC = () => {
  const [phase, setPhase] = useState<'loading' | 'opening' | 'done'>('loading');
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const started = performance.now();
    let timer = 0,
      gone = 0;
    const open = () => {
      window.removeEventListener(BOARD_READY_EVENT, open);
      void document.fonts.ready.then(() => {
        timer = window.setTimeout(
          () => {
            setPhase('opening');
            gone = window.setTimeout(() => setPhase('done'), 800);
          },
          Math.max(150, MIN_MS - (performance.now() - started)),
        );
      });
    };
    window.addEventListener(BOARD_READY_EVENT, open);
    const warn = window.setTimeout(() => setSlow(true), 8000);
    return () => {
      window.removeEventListener(BOARD_READY_EVENT, open);
      [timer, gone, warn].forEach(clearTimeout);
    };
  }, []);

  if (phase === 'done') return null;
  return (
    <div className={`board-opening${phase === 'opening' ? ' is-open' : ''}`}>
      <i className="bo-l" />
      <i className="bo-r" />
      <div className="bo-center" role="status">
        <span className="bo-gem" />
        <p>Abrindo a mesa</p>
        <span className="bo-bar">
          <b />
        </span>
        {slow && <small>Ainda conectando. Se o servidor estava parado, isso pode levar um minuto.</small>}
      </div>
    </div>
  );
};
