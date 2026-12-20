// Preferência de movimento: segue o sistema ("reduzir movimento"), a menos que a pessoa tenha escolhido
// ativar as animações só no Tessera (guardado neste navegador).
const KEY = 'tessera.motion';
const MQ = '(prefers-reduced-motion: reduce)';

export const systemReducesMotion = (): boolean => typeof matchMedia === 'function' && matchMedia(MQ).matches;
export function motionForced(): boolean {
  try { return localStorage.getItem(KEY) === 'on'; } catch { return false; }
}
/** true quando as animações devem ficar desligadas */
export const reducedMotion = (): boolean => systemReducesMotion() && !motionForced();

/** com a escolha "ativar no Tessera", desliga as regras CSS de @media (prefers-reduced-motion: reduce) */
export function applyMotionPreference(): void {
  const forced = motionForced();
  document.documentElement.classList.toggle('force-motion', forced);
  if (!forced) return;
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try { rules = sheet.cssRules; } catch { continue; }       // folha de outra origem: ignora
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSMediaRule && /prefers-reduced-motion:\s*reduce/.test(rule.conditionText || rule.media.mediaText)) {
        rule.media.mediaText = 'not all';
      }
    }
  }
}
export function setMotionForced(on: boolean): void {
  try { if (on) localStorage.setItem(KEY, 'on'); else localStorage.removeItem(KEY); } catch { /* sem storage */ }
  applyMotionPreference();
}
