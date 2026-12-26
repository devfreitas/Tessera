/** validação e saneamento de dados vindos do cliente (nunca confiamos no que chega pelo WebSocket) */

export const clamp = (n: unknown, a: number, b: number): number => Math.max(a, Math.min(b, Math.floor(Number(n) || 0)));

/** texto curto (nomes): corta em 24 caracteres e remove espaços nas pontas */
export const clean = (s: unknown): string =>
  String(s ?? '')
    .slice(0, 24)
    .trim();

export const okColor = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

/** só aceita imagens raster em base64 (PNG, JPEG, WebP, GIF); SVG e outros formatos ficam de fora */
const IMG_RE = /^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
export const okImg = (s: unknown, max: number): s is string =>
  typeof s === 'string' && s.length < max && IMG_RE.test(s);
