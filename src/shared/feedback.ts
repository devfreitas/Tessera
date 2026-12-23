/** regras do formulário de feedback, as mesmas no navegador e no servidor */
export const FEEDBACK_NAME_MAX = 60;
export const FEEDBACK_MIN = 10;
export const FEEDBACK_MAX = 2000;

export type Feedback = { name: string; email: string; message: string };

const oneLine = (value: unknown) => (typeof value === 'string' ? value : '').replace(/[\s\p{Cc}]+/gu, ' ').trim();

export function parseFeedback(body: unknown): Feedback | { error: string } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const name = oneLine(b.name), email = oneLine(b.email);
  const message = (typeof b.message === 'string' ? b.message : '').trim();
  if (name.length > FEEDBACK_NAME_MAX) return { error: `O nome pode ter até ${FEEDBACK_NAME_MAX} caracteres.` };
  if (email && (email.length > 254 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email))) return { error: 'Informe um e-mail válido ou deixe o campo vazio.' };
  if (message.length < FEEDBACK_MIN) return { error: `Escreva uma mensagem com pelo menos ${FEEDBACK_MIN} caracteres.` };
  if (message.length > FEEDBACK_MAX) return { error: `A mensagem pode ter até ${FEEDBACK_MAX} caracteres.` };
  return { name, email, message };
}
