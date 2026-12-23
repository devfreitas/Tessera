/** Foto de perfil da campanha: JPEG, PNG ou WebP pequeno, guardado como data URL. */
export const AVATAR_MAX_CHARS = 140_000;
const AVATAR_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** null = remover; undefined = valor inválido */
export function parseAvatar(raw: unknown): string | null | undefined {
  if (raw === null) return null;
  if (typeof raw !== 'string' || raw.length > AVATAR_MAX_CHARS || !AVATAR_RE.test(raw)) return undefined;
  return raw;
}
