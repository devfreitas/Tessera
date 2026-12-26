/** pedido de feedback enviado por e-mail a quem participou, quando o Mestre finaliza a sessão */
import { fmtDuration } from '../../src/shared/duration';
import { displayName } from '../../src/shared/profile';
import { prisma } from '../core/db';
import { mailConfig, mailEnvNames, mailInUse, sendMail, siteUrl } from './mail';
import type { Room } from '../table/room';

/** evita e-mails repetidos quando a sessão é finalizada duas vezes seguidas */
export const SESSION_MAIL_COOLDOWN_MS = 30 * 1000;
/** teto diário, para um abuso não consumir a cota do mês */
const SESSION_MAIL_DAILY_MAX = 60;
const DAY_MS = 24 * 60 * 60 * 1000;
const lastMailedAt = new Map<string, number>();
let day = { start: 0, count: 0 };

export type SessionMailResult =
  | { status: 'off' } // instância sem e-mail configurado
  | { status: 'misconfigured'; missing: string[] }
  | { status: 'done'; sent: number; failed: number; recent: number; capped: number; error?: string };

/** quem esteve na sessão: os conectados agora e os que passaram por ela e saíram antes do fim */
export const sessionParticipants = (r: Pick<Room, 'clients' | 'sessionUsers'>): string[] => [
  ...new Set([...(r.sessionUsers ?? []), ...[...r.clients].map((c) => c.userId)]),
];

async function deliver(campaignId: string, userIds: string[], secs: number, now: number): Promise<SessionMailResult> {
  if (!mailConfig('session')) {
    if (!mailInUse()) return { status: 'off' };
    return {
      status: 'misconfigured',
      missing: mailEnvNames('session')
        .filter((v) => !v.found)
        .map((v) => `EMAILJS_${v.name}_1`),
    };
  }
  const result = {
    status: 'done' as const,
    sent: 0,
    failed: 0,
    recent: 0,
    capped: 0,
    error: undefined as string | undefined,
  };

  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { name: true } });
  if (!campaign) return result;
  // só quem continua sendo membro da campanha
  const members = await prisma.campaignMember.findMany({
    where: { campaignId, userId: { in: userIds } },
    select: { userId: true, role: true, user: { select: { name: true, nickname: true, email: true } } },
  });
  const date = new Date(now).toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const url = siteUrl();
  if (now - day.start >= DAY_MS) day = { start: now, count: 0 };

  await Promise.all(
    members.map(async (m) => {
      if (now - (lastMailedAt.get(m.userId) ?? -Infinity) < SESSION_MAIL_COOLDOWN_MS) {
        result.recent++;
        return;
      }
      if (day.count >= SESSION_MAIL_DAILY_MAX) {
        result.capped++;
        return;
      }
      day.count++;
      lastMailedAt.set(m.userId, now); // marca antes de enviar, para dois encerramentos seguidos não duplicarem
      const to = displayName(m.user),
        email = m.user.email;
      const mail = await sendMail('session', {
        to_email: email,
        email,
        user_email: email,
        to_name: to,
        name: to,
        user_name: to,
        campaign_name: campaign.name,
        title: campaign.name,
        role: m.role === 'GM' ? 'Mestre' : 'Jogador',
        session_date: date,
        time: date,
        session_duration: fmtDuration(secs),
        feedback_url: url ? `${url}/contribuir#feedback` : '',
      });
      if (mail.ok) {
        result.sent++;
        return;
      }
      result.failed++;
      result.error = mail.error;
      lastMailedAt.delete(m.userId);
      day.count--;
    }),
  );
  return result;
}

function describe(r: SessionMailResult): string {
  if (r.status === 'off') return 'EmailJS não configurado';
  if (r.status === 'misconfigured') return `faltam variáveis: ${r.missing.join(', ')}`;
  return `${r.sent} enviado(s), ${r.failed} falha(s), ${r.recent} já avisado(s), ${r.capped} acima do teto diário`;
}

/** Nunca lança: uma falha no e-mail não pode atrapalhar a mesa. Todo encerramento deixa uma linha no log. */
export async function sendSessionFeedback(
  campaignId: string,
  userIds: string[],
  secs: number,
  now = Date.now(),
): Promise<SessionMailResult> {
  let result: SessionMailResult;
  try {
    result = await deliver(campaignId, userIds, secs, now);
  } catch (e) {
    console.error('e-mail de fim de sessão', (e as Error).message);
    result = {
      status: 'done',
      sent: 0,
      failed: userIds.length,
      recent: 0,
      capped: 0,
      error: 'erro ao ler os participantes',
    };
  }
  console.info(`e-mail de fim de sessão: ${describe(result)}`);
  return result;
}

/** aviso curto para o Mestre na mesa; null quando não há o que dizer */
export function sessionMailNotice(r: SessionMailResult): string | null {
  if (r.status === 'off') return null;
  if (r.status === 'misconfigured')
    return `E-mail de feedback não enviado. Faltam no servidor: ${r.missing.join(', ')}.`;
  if (r.failed) {
    const code = r.error?.match(/respondeu (\d{3})/)?.[1];
    return `O e-mail de feedback falhou${code ? ` (EmailJS respondeu ${code})` : ''}. O motivo está no log do servidor.`;
  }
  if (r.sent) return `Pedido de feedback enviado por e-mail a ${r.sent} ${r.sent === 1 ? 'pessoa' : 'pessoas'}.`;
  if (r.recent) return 'E-mail de feedback não reenviado: ele acabou de ser enviado.';
  if (r.capped) return 'E-mail de feedback não enviado: o limite diário de envios foi atingido.';
  return null;
}
