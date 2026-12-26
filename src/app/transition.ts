import { flushSync } from 'react-dom';

type VTDoc = Document & { startViewTransition?: (cb: () => void) => unknown };

/** Troca de página com transição suave (View Transitions API). Sem suporte, aplica direto. */
export function viewTransition(update: () => void): void {
  const d = document as VTDoc;
  if (!d.startViewTransition) {
    update();
    return;
  }
  d.startViewTransition(() => {
    flushSync(update);
  });
}
