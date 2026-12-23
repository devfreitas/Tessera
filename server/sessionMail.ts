/** pedido de feedback enviado por e-mail a quem participou, quando o Mestre finaliza a sessão */
import { fmtDuration } from '../src/shared/duration';
import { displayName } from '../src/shared/profile';
import { prisma } from './db';
import { mailConfig, sendMail, siteUrl } from './mail';
import type { Room } from './room';

/** no máximo um pedido por pessoa neste intervalo: protege a cota e evita que o convite vire spam */
export const SESSION_MAIL_COOLDOWN_MS = 6 * 60 * 60 * 1000;
const lastMailedAt = new Map<string, number>();

/** quem esteve na sessão: os conectados agora e os que passaram por ela e saíram antes do fim */
export const sessionParticipants = (r: Pick<Room, 'clients' | 'sessionUsers'>): string[] =>
  [...new Set([...(r.sessionUsers ?? []), ...[...r.clients].map(c => c.userId)])];

/** Nunca lança: uma falha no e-mail não pode atrapalhar a mesa. */
export async function sendSessionFeedback(campaignId: string, userIds: string[], secs: number, now = Date.now()): Promise<void> {
  if (!mailConfig('session') || !userIds.length) return;
  try {
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { name: true } });
    if (!campaign) return;
    // só quem continua sendo membro da campanha
    const members = await prisma.campaignMember.findMany({
      where: { campaignId, userId: { in: userIds } },
      select: { userId: true, role: true, user: { select: { name: true, nickname: true, email: true } } },
    });
    const date = new Date(now).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' });
    const url = siteUrl();

    await Promise.all(members.map(async m => {
      if (now - (lastMailedAt.get(m.userId) ?? -Infinity) < SESSION_MAIL_COOLDOWN_MS) return;
      lastMailedAt.set(m.userId, now);   // marca antes de enviar, para dois encerramentos seguidos não duplicarem
      const to = displayName(m.user);
      const sent = await sendMail('session', {
        to_email: m.user.email, email: m.user.email, to_name: to, name: to,
        campaign_name: campaign.name, title: campaign.name,
        role: m.role === 'GM' ? 'Mestre' : 'Jogador',
        session_date: date, time: date, session_duration: fmtDuration(secs),
        feedback_url: url ? `${url}/contribuir#feedback` : '',
      });
      if (!sent) lastMailedAt.delete(m.userId);
    }));
  } catch (e) { console.error('e-mail de fim de sessão', (e as Error).message); }
}
