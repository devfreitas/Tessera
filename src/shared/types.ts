// Tipos compartilhados entre servidor e cliente: o protocolo WebSocket inteiro está aqui.

export interface Token {
  id: string;
  /** identidade da persona entre cenários (a mesma persona nunca aparece 2x no mesmo cenário) */
  gid?: string;
  name: string;
  color: string;
  col: number;
  row: number;
  size: number;
  owner: string | null;
  ownerName: string | null;
  img?: string;
  hp?: number;
  maxHp?: number;
  pe?: number;
  maxPe?: number;
  conds?: string[];
  /** rodadas restantes por condição (chave = emoji); sem entrada = duração indefinida */
  condT?: Record<string, number>;
  hidden?: boolean;
  /** personagem recém-criado: fica na bandeja de quem criou (`by`) até ser enviado ao mapa */
  staged?: boolean;
  by?: string;
}

export type AreaShape = 'circle' | 'cone' | 'line' | 'square';
export interface Area {
  id: string;
  shape: AreaShape;
  x: number;
  y: number;
  color: string;
  owner: string;
  who: string;
  len?: number; // círculo (raio), cone e linha (comprimento)
  a?: number; // cone e linha: ângulo em radianos
  w?: number;
  h?: number; // quadrado (com sinal)
  /** duração em segundos das áreas temporárias (some sozinha) */
  ttl?: number;
  /** só no servidor: áreas temporárias não são gravadas */
  exp?: number;
}

/** passagem para outro cenário (só o Mestre a vê): quando um peão para na casa, o Mestre confirma a viagem */
export interface Portal {
  id: string;
  name: string;
  col: number;
  row: number;
  to: string;
  tc: number;
  tr: number;
}

export interface Scene {
  id: string;
  name: string;
  fog: number[];
  /** tamanho do mapa em casas; ausente = 21×12 */
  cols?: number;
  rows?: number;
  tokens: Token[];
  areas?: Area[];
  portals?: Portal[];
  notes?: string;
  handout?: string;
}

/** visão resumida de um cenário enviada ao cliente (tokens e notas só para o mestre) */
export interface SceneInfo {
  id: string;
  name: string;
  notes?: string;
  handout?: string;
  tokens?: Pick<Token, 'id' | 'gid' | 'name' | 'color'>[];
  portals?: Portal[];
}

interface InitEntry {
  id: string;
  v: number;
}
export interface Initiative {
  list: InitEntry[];
  turnId: string | null;
  round: number;
  started?: boolean;
}

export interface DieGroup {
  sides: number;
  rolls: number[];
  kept: number[];
  sign: 1 | -1;
}
export interface RollEntry {
  id: string;
  who: string;
  expr: string;
  detail: string;
  total: number;
  /** nome da macro usada (ex.: "Ataque de espada"), quando houver */
  label?: string;
  dice: DieGroup[];
  mod: number;
  secret: boolean;
  ts: number;
  /** rolagem secreta que o Mestre já revelou aos jogadores (secret passa a false) */
  revealed?: boolean;
  /** só o Mestre vê: instante (ms) em que a revelação agendada acontece */
  revealAt?: number;
}

export interface PlayerInfo {
  id: string;
  name: string;
  role: 'GM' | 'PLAYER';
}
/** mensagem do chat; `to` preenchido = sussurro ('gm' ou o id de um jogador) */
export interface ChatMsg {
  id: string;
  ts: number;
  from: string;
  fromId: string;
  role: 'GM' | 'PLAYER';
  text: string;
  to?: string;
  toName?: string;
}
/** documento da mesa: `to` = 'all', lista de ids de jogadores, ou [] (rascunho só do Mestre). Jogadores sempre recebem 'all'. */
export interface Handout {
  id: string;
  title: string;
  kind: 'text' | 'image';
  body: string;
  to: 'all' | string[];
  ts: number;
}

/** ficha genérica de personagem (atributos, perícias, inventário). Guardada à parte dos peões: só Mestre e dono a recebem. */
export interface Sheet {
  cls: string;
  level: number;
  attrs: { name: string; value: number }[];
  skills: { name: string; bonus: number }[];
  items: { name: string; qty: number; note: string }[];
  notes: string;
}

/** macro de rolagem de um jogador (ex.: "Ataque de espada" = 1d20+5) */
export interface Macro {
  id: string;
  name: string;
  expr: string;
}

// ---------- cliente → servidor ----------
export type ClientMsg =
  | { type: 'sessionStart' }
  | { type: 'sessionEnd' }
  | {
      type: 'addToken';
      name: string;
      color: string;
      img?: string | null;
      col: number;
      row: number;
      hp?: number;
      pe?: number;
    }
  | { type: 'moveToken'; id: string; col: number; row: number }
  | { type: 'placeToken'; id: string; col: number; row: number }
  | {
      type: 'editToken';
      id: string;
      name?: string;
      color?: string;
      img?: string | null;
      hp?: number | null;
      maxHp?: number;
      pe?: number | null;
      maxPe?: number;
      conds?: string[];
      condT?: Record<string, number>;
      size?: number;
    }
  | { type: 'hideToken'; id: string; hidden: boolean }
  | { type: 'freeToken'; id: string }
  | { type: 'removeToken'; id: string }
  | { type: 'undo' }
  | { type: 'roll'; expr: string; name: string; secret?: boolean; label?: string }
  | { type: 'revealRoll'; id: string; delay?: number } // só o Mestre; delay em segundos (0 = agora)
  | { type: 'cancelReveal'; id: string }
  | { type: 'ping'; name: string; fx: number; fy: number }
  | { type: 'setImage'; image: string }
  | { type: 'clearImage' }
  | { type: 'addScene'; name?: string }
  | { type: 'renameScene'; id: string; name: string }
  | { type: 'deleteScene'; id: string }
  | { type: 'switchScene'; id: string }
  | { type: 'importTokens'; fromSceneId: string; mode: 'duplicate' | 'replace' | 'move'; ids?: string[] }
  | {
      type: 'addArea';
      shape: AreaShape;
      x: number;
      y: number;
      color: string;
      ttl?: boolean;
      ttlSec?: number;
      who: string;
      len?: number;
      a?: number;
      w?: number;
      h?: number;
    }
  | { type: 'clearAreas' }
  | { type: 'addPortal'; name: string; col: number; row: number; to: string; tc: number; tr: number }
  | { type: 'delPortal'; id: string }
  | { type: 'usePortal'; portalId: string; tokenId: string; group?: boolean }
  | { type: 'ruler'; a: { col: number; row: number } | null; c?: { col: number; row: number } }
  | { type: 'removeArea'; id: string }
  | { type: 'setNotes'; id: string; notes: string }
  | { type: 'setHandout'; id: string; handout: string }
  | { type: 'fog'; cells: number[]; hidden: boolean }
  | { type: 'fogAll'; hidden: boolean }
  | { type: 'initAdd'; id: string; v: number }
  | { type: 'initRemove'; id: string }
  | { type: 'initNext' }
  | { type: 'initClear' }
  | { type: 'chat'; text: string; to?: string }
  | { type: 'handoutSave'; id?: string; title: string; kind: 'text' | 'image'; body: string; to: 'all' | string[] }
  | { type: 'handoutDelete'; id: string }
  | { type: 'macrosSave'; macros: Macro[] }
  | { type: 'sheetGet'; id: string }
  | { type: 'sheetSave'; id: string; sheet: Sheet };

// ---------- servidor → cliente ----------
export interface StateMsg {
  type: 'state';
  master: boolean;
  sessionActive: boolean;
  scenes: SceneInfo[];
  current: string;
  image: string | null;
  fog: number[];
  areas: Area[];
  cols: number;
  rows: number;
  tokens: Token[];
  init: Initiative;
  me: string;
  rolls: RollEntry[];
}
export type ServerMsg =
  | StateMsg
  | { type: 'session'; active: boolean }
  | { type: 'campaign'; id: string; userId: string }
  | { type: 'archiveChanged' }
  | { type: 'tokens'; tokens: Token[]; init: Initiative }
  | { type: 'scenes'; scenes: SceneInfo[]; current: string }
  | {
      type: 'scene';
      scenes: SceneInfo[];
      current: string;
      image: string | null;
      fog: number[];
      areas: Area[];
      cols: number;
      rows: number;
      tokens: Token[];
      init: Initiative;
    }
  | { type: 'image'; id: string; image: string | null }
  | { type: 'fog'; fog: number[] }
  | { type: 'handout'; id: string; handout: string }
  | { type: 'areas'; areas: Area[] }
  | { type: 'ruler'; by: string; who: string; a: { col: number; row: number } | null; c?: { col: number; row: number } }
  | { type: 'moved'; id: string; col: number; row: number }
  | { type: 'init'; init: Initiative }
  | { type: 'roll'; roll: RollEntry }
  | { type: 'rollUpdate'; roll: RollEntry } // só ao Mestre: revelação agendada ou cancelada
  | { type: 'rollReveal'; roll: RollEntry } // a todos: o Mestre revelou a rolagem
  | { type: 'ping'; fx: number; fy: number; who: string }
  | { type: 'settings'; settings: import('./settings').CampaignSettings }
  | { type: 'chat'; msg: ChatMsg }
  | { type: 'chatHistory'; msgs: ChatMsg[] }
  | { type: 'players'; players: PlayerInfo[] }
  | { type: 'handouts'; handouts: Handout[] }
  | { type: 'macros'; macros: Macro[] }
  | { type: 'sheet'; id: string; sheet: Sheet | null; name: string }
  | { type: 'theme'; theme: string } // tema visual da campanha (no connect e quando o Mestre troca)
  | { type: 'portalPrompt'; portalId: string; tokenId: string } // só ao Mestre: um peão parou numa passagem
  | { type: 'error'; msg: string }
  | { type: 'toast'; msg: string };
