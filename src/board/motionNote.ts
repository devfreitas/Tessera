// Aviso na entrada da mesa quando o sistema pede "reduzir movimento" (no Windows: Efeitos de animação desligados).
import { ChevronRight, CloudFog, Dices, Sparkles } from 'lucide';
import { iconSvg } from '../iconSvg';
import { motionForced, reducedMotion, setMotionForced, systemReducesMotion } from '../motion';

const KEY = 'tessera.motionNote.v1';
const ICON = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h8"/></svg>';

function enableAnimations(): void {
  setMotionForced(true);
  const a = document.getElementById('danim') as HTMLInputElement | null;
  if (a) { a.checked = true; a.dispatchEvent(new Event('change', { bubbles: true })); a.removeAttribute('title'); }
  document.getElementById('motionBack')?.remove();
}

/** quem escolheu ativar no Tessera pode voltar a respeitar o sistema, pelo painel de Dados */
function addRevert(): void {
  const row = document.querySelector('#dice .dtog');
  if (!row || document.getElementById('motionBack')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'motionBack'; b.className = 'motion-back'; b.textContent = 'Respeitar o sistema';
  b.title = 'Voltar a seguir a configuração de reduzir movimento do seu sistema';
  b.onclick = () => { setMotionForced(false); location.reload(); };
  row.appendChild(b);
}

export function initMotionNote(): void {
  if (!systemReducesMotion()) return;
  if (motionForced()) { addRevert(); return; }
  try { if (localStorage.getItem(KEY) === 'off') return; } catch { /* sem storage: mostra sempre */ }
  if (!reducedMotion()) return;
  const el = document.createElement('div');
  el.id = 'motionNote'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'mnT');
  el.innerHTML = `
    <div class="mn-card">
      <header class="mn-head">
        <span class="mn-ico">${ICON}</span>
        <div><small>Aviso</small><h2 id="mnT">Animações reduzidas</h2></div>
      </header>
      <p class="mn-lead">Seu sistema está com <b>reduzir movimento</b> ligado (no Windows, os <b>Efeitos de animação</b> estão desligados). O Tessera respeita isso, então algumas ferramentas aparecem <b>só com os números</b>:</p>
      <ul class="mn-chips">
        <li>${iconSvg(Dices)} Dados em 3D</li><li>${iconSvg(CloudFog)} Névoa em movimento</li><li>${iconSvg(Sparkles)} Brilhos e transições</li>
      </ul>
      <h3>Para ligar no sistema</h3>
      <ol class="mn-steps">
        <li><span class="mn-os">Windows 11</span><span>Configurações <kbd>Win</kbd> + <kbd>I</kbd> ${iconSvg(ChevronRight)} Acessibilidade ${iconSvg(ChevronRight)} Efeitos visuais ${iconSvg(ChevronRight)} <b>Efeitos de animação</b></span></li>
        <li><span class="mn-os">Windows 10</span><span>Configurações ${iconSvg(ChevronRight)} Facilidade de Acesso ${iconSvg(ChevronRight)} Vídeo ${iconSvg(ChevronRight)} <b>Mostrar animações no Windows</b></span></li>
        <li><span class="mn-os">macOS</span><span>Ajustes do Sistema ${iconSvg(ChevronRight)} Acessibilidade ${iconSvg(ChevronRight)} Monitor ${iconSvg(ChevronRight)} desligue <b>Reduzir movimento</b></span></li>
      </ol>
      <p class="mn-hint">Depois de mudar, atualize a página (<kbd>F5</kbd>).</p>
      <div class="mn-or"><span>ou, sem mexer no sistema</span></div>
      <button type="button" id="mnForce" class="mn-force">Ativar animações só no Tessera</button>
      <p class="mn-hint mn-center">Vale só neste navegador, e você pode desfazer no painel de Dados.</p>
      <div class="mn-act"><button type="button" id="mnNever">Não mostrar de novo</button><button type="button" id="mnOk">Continuar sem animações</button></div>
    </div>`;
  document.body.appendChild(el);
  const close = (never: boolean) => {
    if (never) { try { localStorage.setItem(KEY, 'off'); } catch { /* ignora */ } }
    el.remove(); document.removeEventListener('keydown', esc, true);
  };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } };
  document.addEventListener('keydown', esc, true);
  const q = (id: string) => el.querySelector<HTMLButtonElement>(id) as HTMLButtonElement;
  q('#mnOk').onclick = () => close(false);
  q('#mnNever').onclick = () => close(true);
  q('#mnForce').onclick = () => { enableAnimations(); close(false); addRevert(); };
  q('#mnForce').focus();
}
