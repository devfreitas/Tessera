/**
 * Envio de e-mail pelo EmailJS (API REST), sempre a partir do servidor: o e-mail dos participantes nunca vai
 * para o navegador de outra pessoa e as chaves não ficam expostas.
 *
 * Dois modelos, escolhidos pelo final do nome da variável: 1 = fim de partida, 2 = formulário de feedback.
 */
const API = 'https://api.emailjs.com/api/v1.0/email/send';
/** o EmailJS aceita 1 requisição por segundo */
export const MAIL_GAP_MS = 1100;
const MAX_PENDING = 60;

export type MailKind = 'session' | 'feedback';
const SUFFIX: Record<MailKind, '1' | '2'> = { session: '1', feedback: '2' };

interface MailConfig { serviceId: string; templateId: string; publicKey: string; privateKey: string }

/** primeira variável preenchida; aceita com ou sem o prefixo VITE_ e com `_1` ou `1` no final */
function readEnv(name: string, suffix: string): string {
  const bases = [`EMAILJS_${name}`, `VITE_EMAILJS_${name}`];
  for (const key of [...bases.flatMap(b => [`${b}_${suffix}`, `${b}${suffix}`]), ...bases]) {
    const value = process.env[key]?.trim();
    if (value) return value;
  }
  return '';
}

/** null quando falta alguma variável obrigatória (o recurso fica desligado) */
export function mailConfig(kind: MailKind): MailConfig | null {
  const s = SUFFIX[kind];
  const serviceId = readEnv('SERVICE_ID', s), templateId = readEnv('TEMPLATE_ID', s), publicKey = readEnv('PUBLIC_KEY', s);
  if (!serviceId || !templateId || !publicKey) return null;
  // a chave privada não aceita o prefixo VITE_, que é reservado a valores que podem ir para o navegador
  const privateKey = (process.env[`EMAILJS_PRIVATE_KEY_${s}`] || process.env.EMAILJS_PRIVATE_KEY || '').trim();
  return { serviceId, templateId, publicKey, privateKey };
}

let queue: Promise<unknown> = Promise.resolve();
let lastSentAt = 0;
let pending = 0;

async function post(kind: MailKind, c: MailConfig, params: Record<string, string>): Promise<boolean> {
  const wait = lastSentAt + MAIL_GAP_MS - Date.now();
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  lastSentAt = Date.now();
  try {
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: c.serviceId, template_id: c.templateId, user_id: c.publicKey,
        ...(c.privateKey ? { accessToken: c.privateKey } : {}),
        template_params: params,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`e-mail (${kind}): EmailJS respondeu ${res.status} ${(await res.text()).slice(0, 200)}`);
    return res.ok;
  } catch (e) {
    console.error(`e-mail (${kind}):`, (e as Error).message);
    return false;
  }
}

/** entra na fila de envio. Nunca lança: devolve false se não estiver configurado ou se o envio falhar. */
export function sendMail(kind: MailKind, params: Record<string, string>): Promise<boolean> {
  const config = mailConfig(kind);
  if (!config || pending >= MAX_PENDING) return Promise.resolve(false);
  pending++;
  const result = queue.then(() => post(kind, config, params)).finally(() => { pending--; });
  queue = result;
  return result;
}

/** endereço público do site, para montar links nos e-mails */
export const siteUrl = (): string =>
  (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, '');
