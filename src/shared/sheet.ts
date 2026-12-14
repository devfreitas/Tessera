/** regras puras da ficha (usadas pelo cliente e pelos testes) */
/** modificador de atributo no estilo d20: floor((valor − 10) / 2) */
export const attrMod = (v: number): number => Math.floor((v - 10) / 2);
export const fmtMod = (n: number): string => (n >= 0 ? `+${n}` : String(n));
