import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { authMiddleware, joinRateLimit } from './auth';
import { prisma } from './db';
import { kickUser, purgeCampaignState, rooms, setRoomSettings, setRoomTheme } from './room';
import { normalizeSettings } from '../src/shared/settings';
import { DEFAULT_THEME, isThemeId } from '../src/shared/themes';

const CODE_RE = /^[A-Z0-9]{6,12}$/;
const newCode = () => crypto.randomBytes(4).toString('hex').toUpperCase();
const RECAP_MAX = 1000;
const validName = (name: string) => name.length >= 2 && name.length <= 80;

/** P2002 = violação de unicidade (código repetido): o chamador tenta outro código */
const isUniqueViolation = (e: unknown) => (e as { code?: string }).code === 'P2002';

const membershipOf = (campaignId: string, userId: string) =>
  prisma.campaignMember.findUnique({ where: { campaignId_userId: { campaignId, userId } } });

/** responde 403 e devolve null se o usuário não for o Mestre da campanha */
async function requireGm(req: Request, res: Response, campaignId: string, message: string) {
  const membership = await membershipOf(campaignId, req.user!.id);
  if (!membership || membership.role !== 'GM') { res.status(403).json({ message }); return null; }
  return membership;
}

export function registerCampaignRoutes(app: Express): void {
  app.get('/api/campaigns', authMiddleware, async (req, res, next) => {
    try {
      const memberships = await prisma.campaignMember.findMany({
        where: { userId: req.user!.id },
        include: { campaign: { include: { _count: { select: { members: true } } } } },
        orderBy: { joinedAt: 'desc' },
      });
      res.json({
        campaigns: memberships.map(m => ({
          id: m.campaign.id, name: m.campaign.name, code: m.campaign.code, role: m.role,
          visibility: String(m.campaign.visibility).toLowerCase(), theme: m.campaign.theme, memberCount: m.campaign._count.members,
          settings: normalizeSettings((m.campaign as { settings?: unknown }).settings),
          recap: m.campaign.recap ?? '', recapAt: m.campaign.recapAt?.toISOString() ?? null,
          lastSessionAt: m.campaign.lastSessionAt?.toISOString() ?? null, lastSessionSecs: m.campaign.lastSessionSecs ?? null,
        })),
      });
    } catch (error) { next(error); }
  });

  app.post('/api/campaigns', authMiddleware, async (req, res, next) => {
    try {
      const name = String(req.body?.name || '').trim();
      if (!validName(name)) { res.status(400).json({ message: 'O nome da partida deve ter entre 2 e 80 caracteres.' }); return; }
      const theme = req.body?.theme === undefined ? DEFAULT_THEME : req.body.theme;
      if (!isThemeId(theme)) { res.status(400).json({ message: 'Tema inválido.' }); return; }
      let campaign: { id: string; name: string; code: string } | undefined;
      for (let attempt = 0; attempt < 5 && !campaign; attempt++) {
        try {
          campaign = await prisma.campaign.create({ data: { name, code: newCode(), visibility: 'PRIVATE', theme, creatorId: req.user!.id, members: { create: { userId: req.user!.id, role: 'GM' } }, ...(req.body?.settings !== undefined ? ({ settings: normalizeSettings(req.body.settings) } as object) : {}) } });
        } catch (e) { if (!isUniqueViolation(e) || attempt === 4) throw e; }
      }
      if (!campaign) throw new Error('Não foi possível gerar o código da partida.');
      res.status(201).json({ campaign: { id: campaign.id, name: campaign.name, code: campaign.code, role: 'GM', visibility: 'private', theme, memberCount: 1 } });
    } catch (error) { next(error); }
  });

  app.post('/api/campaigns/join', authMiddleware, joinRateLimit, async (req, res, next) => {
    try {
      const code = String(req.body?.code || '').trim().toUpperCase();
      if (!CODE_RE.test(code)) { res.status(400).json({ message: 'Código inválido.' }); return; }
      const campaign = await prisma.campaign.findUnique({ where: { code } });
      if (!campaign) { res.status(404).json({ message: 'Nenhuma partida encontrada com esse código.' }); return; }
      const member = await prisma.campaignMember.upsert({
        where: { campaignId_userId: { campaignId: campaign.id, userId: req.user!.id } },
        create: { campaignId: campaign.id, userId: req.user!.id, role: 'PLAYER' },
        update: {},
      });
      res.json({ campaign: { id: campaign.id, name: campaign.name, code: campaign.code, role: member.role, visibility: 'private' } });
    } catch (error) { next(error); }
  });

  /** situação da mesa agora: sessão em andamento e quem está conectado (só para participantes) */
  app.get('/api/campaigns/:id/status', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      if (!await membershipOf(campaignId, req.user!.id)) { res.status(403).json({ message: 'Você não participa desta partida.' }); return; }
      const room = rooms.get(campaignId);
      const online = room ? [...new Set([...room.clients].filter(c => c.readyState === 1).map(c => c.userId))] : [];
      res.setHeader('Cache-Control', 'no-store');
      res.json({ live: !!room?.sessionActive, online });
    } catch (error) { next(error); }
  });

  app.get('/api/campaigns/:id/members', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      if (!await membershipOf(campaignId, req.user!.id)) { res.status(403).json({ message: 'Você não participa desta partida.' }); return; }
      const members = await prisma.campaignMember.findMany({ where: { campaignId }, include: { user: { select: { id: true, name: true } } } });
      res.json({ members: members.map(m => ({ id: m.user.id, name: m.user.name, role: m.role })) });
    } catch (error) { next(error); }
  });

  app.patch('/api/campaigns/:id', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      const data: { name?: string; theme?: string; recap?: string | null; recapAt?: Date | null; settings?: object } = {};
      if (req.body?.name !== undefined) {
        const name = String(req.body.name || '').trim();
        if (!validName(name)) { res.status(400).json({ message: 'O nome da partida deve ter entre 2 e 80 caracteres.' }); return; }
        data.name = name;
      }
      if (req.body?.theme !== undefined) {
        if (!isThemeId(req.body.theme)) { res.status(400).json({ message: 'Tema inválido.' }); return; }
        data.theme = req.body.theme;
      }
      if (req.body?.recap !== undefined) {
        const recap = String(req.body.recap ?? '').trim();
        if (recap.length > RECAP_MAX) { res.status(400).json({ message: `O resumo deve ter até ${RECAP_MAX} caracteres.` }); return; }
        data.recap = recap || null; data.recapAt = recap ? new Date() : null;
      }
      if (req.body?.settings !== undefined) data.settings = normalizeSettings(req.body.settings);
      if (!data.name && !data.theme && data.recap === undefined && !data.settings) { res.status(400).json({ message: 'Nada para atualizar.' }); return; }
      if (!await requireGm(req, res, campaignId, 'Apenas o Mestre pode alterar esta campanha.')) return;
      const updated = await prisma.campaign.update({ where: { id: campaignId }, data });
      if (data.theme) setRoomTheme(campaignId, updated.theme);   // atualiza a mesa em tempo real
      if (data.settings) setRoomSettings(campaignId, normalizeSettings((updated as { settings?: unknown }).settings));
      res.json({ campaign: { id: updated.id, name: updated.name, code: updated.code, theme: updated.theme, recap: updated.recap ?? '', recapAt: updated.recapAt?.toISOString() ?? null, settings: normalizeSettings((updated as { settings?: unknown }).settings) } });
    } catch (error) { next(error); }
  });

  app.post('/api/campaigns/:id/regenerate-code', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      if (!await requireGm(req, res, campaignId, 'Apenas o Mestre pode gerar um novo código.')) return;
      let updated: { id: string; code: string } | undefined;
      for (let attempt = 0; attempt < 5 && !updated; attempt++) {
        try {
          updated = await prisma.campaign.update({ where: { id: campaignId }, data: { code: newCode() } });
        } catch (e) { if (!isUniqueViolation(e) || attempt === 4) throw e; }
      }
      if (!updated) throw new Error('Não foi possível gerar um novo código.');
      res.json({ code: updated.code });
    } catch (error) { next(error); }
  });

  app.delete('/api/campaigns/:id/members/:userId', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      const targetUserId = String(req.params.userId);
      if (!await requireGm(req, res, campaignId, 'Apenas o Mestre pode remover participantes.')) return;
      if (targetUserId === req.user!.id) { res.status(400).json({ message: 'O Mestre não pode remover a si mesmo.' }); return; }
      await prisma.campaignMember.delete({ where: { campaignId_userId: { campaignId, userId: targetUserId } } });
      kickUser(campaignId, targetUserId);   // derruba a conexão em tempo real do participante removido
      res.status(204).end();
    } catch (error) { next(error); }
  });

  app.delete('/api/campaigns/:id/leave', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      const membership = await membershipOf(campaignId, req.user!.id);
      if (!membership) { res.status(404).json({ message: 'Você não participa desta campanha.' }); return; }
      if (membership.role === 'GM') { res.status(400).json({ message: 'O Mestre não pode sair; exclua a campanha se desejar encerrá-la.' }); return; }
      await prisma.campaignMember.delete({ where: { campaignId_userId: { campaignId, userId: req.user!.id } } });
      kickUser(campaignId, req.user!.id);
      res.status(204).end();
    } catch (error) { next(error); }
  });

  app.delete('/api/campaigns/:id', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      if (!await requireGm(req, res, campaignId, 'Apenas o Mestre pode excluir esta campanha.')) return;
      await prisma.campaign.delete({ where: { id: campaignId } });
      await purgeCampaignState(campaignId);   // fecha a sala e apaga o estado do tabuleiro (Redis/arquivos)
      res.status(204).end();
    } catch (error) { next(error); }
  });
}
