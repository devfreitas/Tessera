import { clampDim } from './constants';
/** Configurações da mesa por campanha: o Mestre liga ou desliga ferramentas. Ausente = ligada. */
export const TOOL_INFO = [
  { key: 'ruler', label: 'Régua', desc: 'Medir distâncias no mapa' },
  { key: 'areas', label: 'Áreas de efeito', desc: 'Círculo, cone, linha e quadrado' },
  { key: 'fog', label: 'Neblina de guerra', desc: 'Esconder partes do mapa e peões' },
  { key: 'initiative', label: 'Iniciativa', desc: 'Ordem de turnos e rodadas' },
  { key: 'dice', label: 'Dados', desc: 'Painel de rolagens e macros' },
  { key: 'chat', label: 'Chat', desc: 'Conversa da mesa' },
  { key: 'notes', label: 'Notas', desc: 'Caderno, pistas e quadro da mesa' },
  { key: 'handouts', label: 'Documentos da mesa', desc: 'Cartas, mapas e pistas que o Mestre revela' },
  { key: 'log', label: 'Relatório da sessão', desc: 'Registro do que aconteceu' },
] as const;

export type ToolKey = (typeof TOOL_INFO)[number]['key'];
export interface CampaignSettings {
  tools: Partial<Record<ToolKey, boolean>>;
  /** tamanho dos cenários novos */ map?: { cols: number; rows: number };
}

const KEYS: readonly string[] = TOOL_INFO.map((t) => t.key);

/** aceita qualquer valor vindo de fora e devolve só chaves conhecidas com booleanos (guarda apenas o que está desligado) */
export function normalizeSettings(v: unknown): CampaignSettings {
  const tools: Partial<Record<ToolKey, boolean>> = {};
  const src = (v && typeof v === 'object' ? (v as { tools?: unknown }).tools : null) as Record<string, unknown> | null;
  if (src && typeof src === 'object') for (const k of KEYS) if (src[k] === false) tools[k as ToolKey] = false;
  const m = (v && typeof v === 'object' ? (v as { map?: unknown }).map : null) as {
    cols?: unknown;
    rows?: unknown;
  } | null;
  const out: CampaignSettings = { tools };
  if (m && Number.isFinite(Number(m.cols)) && Number.isFinite(Number(m.rows)))
    out.map = { cols: clampDim(m.cols), rows: clampDim(m.rows) };
  return out;
}

export const toolOn = (s: CampaignSettings | undefined | null, k: ToolKey): boolean => s?.tools?.[k] !== false;
