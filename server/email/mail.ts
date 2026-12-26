/**
 * Envio de e-mail pelo EmailJS (API REST), sempre a partir do servidor: o e-mail dos participantes nunca vai
 * para o navegador de outra pessoa e as chaves não ficam expostas.
 *
 * Dois modelos, escolhidos pelo final do nome da variável: 1 = fim de partida, 2 = formulário de feedback.
 */
const API = 'https://api.emailjs.com/api/v1.0/email/send';
/** o EmailJS aceita 1 requisição por segundo */
const MAIL_GAP_MS = 1100;
const MAX_PENDING = 60;

export type MailKind = 'session' | 'feedback';
const SUFFIX: Record<MailKind, '1' | '2'> = { session: '1', feedback: '2' };

interface MailConfig {
  serviceId: string;
  templateId: string;
  publicKey: string;
  privateKey: string;
}

/** nome da primeira variável preenchida; aceita com ou sem o prefixo VITE_ e com `_1` ou `1` no final */
function findEnv(name: string, suffix: string): string | undefined {
  const bases = [`EMAILJS_${name}`, `VITE_EMAILJS_${name}`];
  return [...bases.flatMap((b) => [`${b}_${suffix}`, `${b}${suffix}`]), ...bases].find((key) =>
    process.env[key]?.trim(),
  );
}
const readEnv = (name: string, suffix: string): string => process.env[findEnv(name, suffix) ?? '']?.trim() ?? '';

/** quais nomes de variável foram encontrados (nunca os valores), para diagnóstico */
export const mailEnvNames = (kind: MailKind) =>
  (['SERVICE_ID', 'TEMPLATE_ID', 'PUBLIC_KEY'] as const).map((name) => ({ name, found: findEnv(name, SUFFIX[kind]) }));

/** há alguma chave do EmailJS nesta instância? (distingue "não usa e-mail" de "faltou uma variável") */
export const mailInUse = (): boolean => Boolean(readEnv('PUBLIC_KEY', '1') || readEnv('PUBLIC_KEY', '2'));

/** null quando falta alguma variável obrigatória (o recurso fica desligado) */
export function mailConfig(kind: MailKind): MailConfig | null {
  const s = SUFFIX[kind];
  const serviceId = readEnv('SERVICE_ID', s),
    templateId = readEnv('TEMPLATE_ID', s),
    publicKey = readEnv('PUBLIC_KEY', s);
  if (!serviceId || !templateId || !publicKey) return null;
  // a chave privada não aceita o prefixo VITE_, que é reservado a valores que podem ir para o navegador
  const privateKey = (process.env[`EMAILJS_PRIVATE_KEY_${s}`] || process.env.EMAILJS_PRIVATE_KEY || '').trim();
  return { serviceId, templateId, publicKey, privateKey };
}

export type MailResult = { ok: true } | { ok: false; error: string };

let queue: Promise<unknown> = Promise.resolve();
let lastSentAt = 0;
let pending = 0;

async function post(kind: MailKind, c: MailConfig, params: Record<string, string>): Promise<MailResult> {
  const wait = lastSentAt + MAIL_GAP_MS - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastSentAt = Date.now();
  try {
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: c.serviceId,
        template_id: c.templateId,
        user_id: c.publicKey,
        ...(c.privateKey ? { accessToken: c.privateKey } : {}),
        template_params: params,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true };
    const error = `EmailJS respondeu ${res.status} ${(await res.text()).slice(0, 200)}`;
    console.error(`e-mail (${kind}): ${error}`);
    return { ok: false, error };
  } catch (e) {
    console.error(`e-mail (${kind}):`, (e as Error).message);
    return { ok: false, error: (e as Error).message };
  }
}

/** entra na fila de envio. Nunca lança: o resultado diz se saiu e, se não, por quê. */
export function sendMail(kind: MailKind, params: Record<string, string>): Promise<MailResult> {
  const config = mailConfig(kind);
  if (!config) return Promise.resolve({ ok: false, error: `modelo ${SUFFIX[kind]} não configurado` });
  if (pending >= MAX_PENDING) return Promise.resolve({ ok: false, error: 'fila de envio cheia' });
  pending++;
  const result = queue
    .then(() => post(kind, config, params))
    .finally(() => {
      pending--;
    });
  queue = result;
  return result;
}

/** endereço público do site, para montar links nos e-mails */
export const siteUrl = (): string =>
  (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, '');
