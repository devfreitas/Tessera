export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 40;

/** nome que os outros veem: o apelido, quando há um */
export const displayName = (user: { name: string; nickname?: string | null }): string =>
  user.nickname?.trim() || user.name;

/** `null` apaga o apelido; `undefined` = valor inválido */
export function parseNickname(raw: unknown): string | null | undefined {
  if (raw === null) return null;
  if (typeof raw !== 'string') return undefined;
  const value = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!value) return null;
  return value.length >= NICKNAME_MIN && value.length <= NICKNAME_MAX ? value : undefined;
}
