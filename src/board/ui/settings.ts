// Ferramentas ligadas/desligadas pelo Mestre na Home (por campanha). Só visual no cliente; o servidor também ignora
// mensagens de neblina e áreas quando desligadas.
import { type CampaignSettings, TOOL_INFO, type ToolKey, toolOn } from '../../shared/settings';
import { closePanel, type PanelId } from './panels';
import { RT } from '../state';
import { setMode } from '../map/tools';

const PANEL_OF: Partial<Record<ToolKey, PanelId>> = {
  dice: 'dice',
  chat: 'chatPanel',
  log: 'logPanel',
  notes: 'notes',
};

let SETTINGS: CampaignSettings = { tools: {} };

export function applySettings(s: CampaignSettings): void {
  SETTINGS = s || { tools: {} };
  for (const t of TOOL_INFO) {
    const on = toolOn(SETTINGS, t.key);
    document.body.classList.toggle('tool-off-' + t.key, !on);
    if (!on) {
      const p = PANEL_OF[t.key];
      if (p) closePanel(p);
    }
  }
  if (!toolOn(SETTINGS, 'areas') && RT.mode === 'areas') setMode('move');
  if (!toolOn(SETTINGS, 'fog') && RT.mode === 'fog') setMode('move');
  if (!toolOn(SETTINGS, 'ruler') && RT.mode === 'ruler') setMode('move');
}

export const isToolOn = (k: ToolKey): boolean => toolOn(SETTINGS, k);
