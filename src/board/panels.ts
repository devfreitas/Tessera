// Painéis laterais (chat, documentos, relatório): só um fica aberto por vez.
export const SIDE_PANELS = ['chatPanel', 'hoPanel', 'logPanel'] as const;

export function closeSidePanels(): void {
  for (const id of SIDE_PANELS) document.getElementById(id)?.classList.remove('open');
}
