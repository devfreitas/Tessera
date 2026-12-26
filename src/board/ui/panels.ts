// Gavetas laterais da mesa: Dados, Chat, Documentos e Relatório (direita, uma por vez) e Notas (esquerda).
// Este módulo cuida só de abrir/fechar, do botão marcado na doca e de abrir espaço no mapa; o conteúdo
// de cada painel continua nos módulos de origem.

export type PanelId = 'dice' | 'chatPanel' | 'hoPanel' | 'logPanel' | 'notes';

interface PanelDef {
  side: 'l' | 'r';
  btn: string;
}
const PANELS: Record<PanelId, PanelDef> = {
  dice: { side: 'r', btn: 'diceBtn' },
  chatPanel: { side: 'r', btn: 'chatBtn' },
  hoPanel: { side: 'r', btn: 'hoBtn' },
  logPanel: { side: 'r', btn: 'logBtn' },
  notes: { side: 'l', btn: 'notesBtn' },
};
const IDS = Object.keys(PANELS) as PanelId[];

const GAP = 14; // distância da gaveta à borda da tela
const MIN_MAP = 620; // largura mínima que o mapa precisa para a gaveta empurrá-lo (senão ela sobrepõe)
const MOBILE = 760; // abaixo disso as gavetas viram folhas de tela cheia, uma por vez

const el = (id: string) => document.getElementById(id);
const order: PanelId[] = []; // do mais antigo ao mais recente aberto (para o Esc fechar o último)

export function isPanelOpen(id: PanelId): boolean {
  return !!el(id)?.classList.contains('open');
}

function paint(id: PanelId, open: boolean): void {
  el(id)?.classList.toggle('open', open);
  const b = el(PANELS[id].btn);
  if (b) {
    b.classList.toggle('pon', open);
    b.setAttribute('aria-pressed', open ? 'true' : 'false');
  }
  const i = order.indexOf(id);
  if (i >= 0) order.splice(i, 1);
  if (open) order.push(id);
}

/** Recalcula quanto o mapa deve ceder para as gavetas abertas (só em telas largas). */
export function syncPanelLayout(): void {
  const root = document.documentElement;
  const w = (id: PanelId) => (isPanelOpen(id) ? (el(id)?.offsetWidth || 0) + GAP : 0);
  const wr = Math.max(0, ...IDS.filter((i) => PANELS[i].side === 'r').map(w));
  const wl = Math.max(0, ...IDS.filter((i) => PANELS[i].side === 'l').map(w));
  let pr = 0,
    pl = 0;
  const dt = innerWidth > MOBILE && document.body.classList.contains('tray-open') ? 178 : 0; // bandeja de guardados
  if (innerWidth > MOBILE) {
    if (wr && innerWidth - wr - dt - 60 >= MIN_MAP) pr = wr;
    if (wl && innerWidth - pr - wl - dt - 60 >= MIN_MAP) pl = wl;
  }
  root.style.setProperty('--dr', pr + 'px');
  root.style.setProperty('--dt', dt + 'px');
  root.style.setProperty('--dl', pl + dt + 'px');
  document.body.classList.toggle('drawer-open', IDS.some(isPanelOpen));
}

function openPanel(id: PanelId): void {
  const mobile = innerWidth <= MOBILE;
  for (const o of IDS) {
    if (o !== id && isPanelOpen(o) && (mobile || PANELS[o].side === PANELS[id].side)) paint(o, false);
  }
  // duas gavetas só convivem se o mapa ainda couber entre elas; senão a anterior fecha
  if (!mobile) {
    const others = IDS.filter((o) => o !== id && isPanelOpen(o));
    const used =
      (el(id)?.offsetWidth || 0) +
      others.reduce((n, o) => n + (el(o)?.offsetWidth || 0), 0) +
      GAP * (others.length + 1);
    if (others.length && innerWidth - used - 60 < MIN_MAP) others.forEach((o) => paint(o, false));
  }
  paint(id, true);
  syncPanelLayout();
}

export function closePanel(id: PanelId): void {
  if (!isPanelOpen(id)) return;
  paint(id, false);
  syncPanelLayout();
}

/** Alterna o painel e devolve o novo estado (true = aberto). */
export function togglePanel(id: PanelId): boolean {
  if (isPanelOpen(id)) {
    closePanel(id);
    return false;
  }
  openPanel(id);
  return true;
}

/** Fecha o painel aberto mais recentemente. Devolve false se não havia nenhum. */
export function closeTopPanel(): boolean {
  const id = order[order.length - 1];
  if (!id) return false;
  closePanel(id);
  return true;
}

export function initPanels(): void {
  addEventListener('resize', syncPanelLayout);
  for (const id of IDS) {
    const b = el(PANELS[id].btn);
    b?.setAttribute('aria-pressed', 'false');
    b?.setAttribute('aria-controls', id);
  }
  syncPanelLayout();
}
