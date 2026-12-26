/** registra data e duração da última sessão jogada (mostradas no painel de entrada da campanha) */
import { prisma } from '../core/db';
import type { Room } from '../table/room';

/** sessões mais curtas que isto não contam (clicou em Iniciar e Finalizar sem jogar) */
export const MIN_SESSION_SECS = 60;

/** duração em segundos, ou null se a sessão não começou ou foi curta demais; `now` existe para os testes */
export function sessionSeconds(startedAt: number | undefined, now = Date.now()): number | null {
  if (!startedAt) return null;
  const secs = Math.round((now - startedAt) / 1000);
  return secs >= MIN_SESSION_SECS ? secs : null;
}

/** chamar ao encerrar a sessão (ou quando a mesa fecha com a sessão aberta). Nunca lança: falha só gera log. */
export async function recordSessionEnd(r: Pick<Room, 'name' | 'sessionStartedAt'>): Promise<void> {
  const secs = sessionSeconds(r.sessionStartedAt);
  r.sessionStartedAt = undefined;
  if (secs === null) return;
  try {
    await prisma.campaign.update({ where: { id: r.name }, data: { lastSessionAt: new Date(), lastSessionSecs: secs } });
  } catch (e) {
    console.error('sessionLog', (e as Error).message);
  }
}
