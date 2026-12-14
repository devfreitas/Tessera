import type React from 'react';

/** Atualiza as variáveis CSS `--px` e `--py` com a posição do ponteiro relativa ao elemento. */
export function trackPointerGlow(e: React.PointerEvent<HTMLElement>): void {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--px', `${(e.clientX - rect.left).toFixed(1)}px`);
  e.currentTarget.style.setProperty('--py', `${(e.clientY - rect.top).toFixed(1)}px`);
}
