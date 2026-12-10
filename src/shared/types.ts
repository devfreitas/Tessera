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
  hp?: number; maxHp?: number;
  pe?: number; maxPe?: number;
  conds?: string[];
  hidden?: boolean;
}

export type AreaShape = 'circle' | 'cone' | 'line' | 'square';
export interface Area {
  id: string;
  shape: AreaShape;
  x: number; y: number;
  color: string;
  owner: string;
  who: string;
  len?: number;            // círculo (raio), cone e linha (comprimento)
  a?: number;              // cone e linha: ângulo em radianos
  w?: number; h?: number;  // quadrado (com sinal)
  /** só no servidor: áreas temporárias não são gravadas */
  exp?: number;
}

export interface Scene {
  id: string;
  name: string;
  fog: number[];
  tokens: Token[];
  areas?: Area[];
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
}

export interface InitEntry { id: string; v: number }
export interface Initiative { list: InitEntry[]; turnId: string | null; round: number; started?: boolean }

export interface DieGroup { sides: number; rolls: number[]; kept: number[]; sign: 1 | -1 }
export interface RollEntry {
  id: string; who: string; expr: string; detail: string; total: number;
  dice: DieGroup[]; mod: number; secret: boolean; ts: number;
  /** rolagem secreta que o Mestre já revelou aos jogadores (secret passa a false) */
  revealed?: boolean;
  /** só o Mestre vê: instante (ms) em que a revelação agendada acontece */
  revealAt?: number;
}

// ---------- cliente → servidor ----------
export type ClientMsg =
  | { type: 'sessionStart' } | { type: 'sessionEnd' }
  | { type: 'addToken'; name: string; color: string; img?: string | null; col: number; row: number; hp?: number; pe?: number }
  | { type: 'moveToken'; id: string; col: number; row: number }
  | { type: 'editToken'; id: string; name?: string; color?: string; img?: string | null; hp?: number | null; maxHp?: number; pe?: number | null; maxPe?: number; conds?: string[]; size?: number }
  | { type: 'hideToken'; id: string; hidden: boolean }
  | { type: 'freeToken'; id: string }
  | { type: 'removeToken'; id: string }
  | { type: 'undo' }
  | { type: 'roll'; expr: string; name: string; secret?: boolean }
  | { type: 'revealRoll'; id: string; delay?: number }   // só o Mestre; delay em segundos (0 = agora)
  | { type: 'cancelReveal'; id: string }
  | { type: 'ping'; name: string; fx: number; fy: number }
  | { type: 'setImage'; image: string } | { type: 'clearImage' }
  | { type: 'addScene'; name?: string } | { type: 'renameScene'; id: string; name: string }
  | { type: 'deleteScene'; id: string } | { type: 'switchScene'; id: string }
  | { type: 'importTokens'; fromSceneId: string; mode: 'duplicate' | 'replace' | 'move'; ids?: string[] }
  | { type: 'addArea'; shape: AreaShape; x: number; y: number; color: string; ttl?: boolean; who: string; len?: number; a?: number; w?: number; h?: number }
  | { type: 'clearAreas' }
  | { type: 'setNotes'; id: string; notes: string }
  | { type: 'setHandout'; id: string; handout: string }
  | { type: 'fog'; cells: number[]; hidden: boolean } | { type: 'fogAll'; hidden: boolean }
  | { type: 'initAdd'; id: string; v: number } | { type: 'initRemove'; id: string }
  | { type: 'initNext' } | { type: 'initClear' };

// ---------- servidor → cliente ----------
export interface StateMsg {
  type: 'state'; master: boolean; sessionActive: boolean;
  scenes: SceneInfo[]; current: string; image: string | null; fog: number[]; areas: Area[];
  tokens: Token[]; init: Initiative; me: string; rolls: RollEntry[];
}
export type ServerMsg =
  | StateMsg
  | { type: 'session'; active: boolean }
  | { type: 'tokens'; tokens: Token[]; init: Initiative }
  | { type: 'scenes'; scenes: SceneInfo[]; current: string }
  | { type: 'scene'; scenes: SceneInfo[]; current: string; image: string | null; fog: number[]; areas: Area[]; tokens: Token[]; init: Initiative }
  | { type: 'image'; id: string; image: string | null }
  | { type: 'fog'; fog: number[] }
  | { type: 'handout'; id: string; handout: string }
  | { type: 'areas'; areas: Area[] }
  | { type: 'moved'; id: string; col: number; row: number }
  | { type: 'init'; init: Initiative }
  | { type: 'roll'; roll: RollEntry }
  | { type: 'rollUpdate'; roll: RollEntry }   // só ao Mestre: revelação agendada ou cancelada
  | { type: 'rollReveal'; roll: RollEntry }   // a todos: o Mestre revelou a rolagem
  | { type: 'ping'; fx: number; fy: number; who: string }
  | { type: 'error'; msg: string }
  | { type: 'toast'; msg: string };
