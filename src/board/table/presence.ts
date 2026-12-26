// Quem está na mesa agora: botão de participantes e lista de pessoas conectadas.
import type { PlayerInfo } from '../../shared/types';
import { $, esc, toast } from '../dom';
import { S } from '../state';

let list: PlayerInfo[] = [];
let known: Set<string> | null = null; // null até chegar a primeira lista (para não avisar "entrou" de quem já estava)

const hue = (id: string) => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
};
const initials = (n: string) =>
  (
    n
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .slice(0, 2)
      .join('') || '?'
  ).toUpperCase();

export function setPresence(players: PlayerInfo[]): void {
  if (known) {
    const now = new Set(players.map((p) => p.id));
    players
      .filter((p) => !known!.has(p.id) && p.id !== S.me)
      .forEach((p) => toast(`<b>${esc(p.name)}</b> entrou na mesa`));
    [...known]
      .filter((id) => !now.has(id))
      .forEach((id) => {
        const p = list.find((x) => x.id === id);
        if (p) toast(`<b>${esc(p.name)}</b> saiu da mesa`);
      });
  }
  known = new Set(players.map((p) => p.id));
  list = [...players].sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'GM' ? -1 : 1));
  render();
}

function render(): void {
  const n = list.length;
  $('presenceBtn').title = 'Ver participantes online';
  $('presenceList').innerHTML =
    list
      .map((p) => {
        const mine = S.tokens.find((t) => t.owner === p.id && !t.staged)?.name;
        return `<li><span class="pr-av" style="--h:${hue(p.id)}">${esc(initials(p.name))}<i class="pr-dot"></i></span>
      <span class="pr-tx"><b>${esc(p.name)}${p.id === S.me ? ' <em>(você)</em>' : ''}</b>${mine ? `<small>joga com ${esc(mine)}</small>` : ''}</span>
      ${p.role === 'GM' ? '<span class="pr-gm">Mestre</span>' : ''}</li>`;
      })
      .join('') || '<li class="pr-empty">Ninguém por aqui.</li>';
  $('presenceHead').textContent = `${n} ${n === 1 ? 'pessoa online' : 'pessoas online'}`;
}

export function initPresence(): void {
  const btn = $('presenceBtn'),
    pop = $('presencePop');
  const close = () => {
    pop.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
  };
  btn.onclick = (e) => {
    e.stopPropagation();
    const open = !pop.classList.contains('open');
    pop.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    if (open) {
      render();
      const r = btn.getBoundingClientRect();
      const margin = 8;
      const width = pop.offsetWidth;
      const left = Math.max(margin, Math.min(r.right - width, innerWidth - width - margin));
      const top = Math.max(margin, Math.min(r.bottom + margin, innerHeight - pop.offsetHeight - margin));
      pop.style.left = `${left}px`;
      pop.style.right = 'auto';
      pop.style.top = `${top}px`;
    }
  };
  document.addEventListener('click', (e) => {
    if (!pop.contains(e.target as Node)) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
}
