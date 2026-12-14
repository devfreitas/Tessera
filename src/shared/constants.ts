export const COLS = 21;
export const ROWS = 12;
export const COND_OK = ['🤢', '💀', '😵', '🔥', '❄️', '😴', '🙈', '🛡️', '🩸', '😱', '⛓️', '✨'] as const;
/** nome de cada condição (a chave é o emoji gravado no token) */
export const COND_LABEL: Record<(typeof COND_OK)[number], string> = {
  '🤢': 'Envenenado', '💀': 'Morrendo', '😵': 'Atordoado', '🔥': 'Em chamas', '❄️': 'Congelado', '😴': 'Dormindo',
  '🙈': 'Cego', '🛡️': 'Protegido', '🩸': 'Sangrando', '😱': 'Amedrontado', '⛓️': 'Impedido', '✨': 'Abençoado',
};

export const DICE_SIDES = [4, 6, 8, 10, 12, 20] as const;
