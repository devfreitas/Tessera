/** Enquadramento quadrado de uma foto: `x`/`y` deslocam o centro da imagem, em pixels do quadro. */
export interface Crop {
  zoom: number;
  x: number;
  y: number;
}

export const CROP_MAX_ZOOM = 4;

/** escala na tela: com zoom 1 o menor lado da imagem cobre exatamente o quadro */
export const cropScale = (zoom: number, width: number, height: number, frame: number): number =>
  (frame / Math.min(width, height)) * zoom;

/** mantém o zoom no intervalo e a imagem sempre cobrindo o quadro inteiro */
export function clampCrop(c: Crop, width: number, height: number, frame: number): Crop {
  const zoom = Math.min(CROP_MAX_ZOOM, Math.max(1, c.zoom));
  const scale = cropScale(zoom, width, height, frame);
  const limit = (size: number) => Math.max(0, (size * scale - frame) / 2);
  const within = (v: number, max: number) => Math.min(max, Math.max(-max, v)) || 0;
  return { zoom, x: within(c.x, limit(width)), y: within(c.y, limit(height)) };
}

/** pedaço da imagem original que está dentro do quadro */
export function cropRect(
  c: Crop,
  width: number,
  height: number,
  frame: number,
): { sx: number; sy: number; side: number } {
  const scale = cropScale(c.zoom, width, height, frame);
  const side = frame / scale;
  return { sx: width / 2 - c.x / scale - side / 2, sy: height / 2 - c.y / scale - side / 2, side };
}
