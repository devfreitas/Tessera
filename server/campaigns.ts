import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { authMiddleware, joinRateLimit } from './auth';
import { prisma } from './db';
import { kickUser, purgeCampaignState } from './room';

const CODE_RE = /^[A-Z0-9]{6,12}$/;
const newCode = () => crypto.randomBytes(4).toString('hex').toUpperCase();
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
          visibility: String(m.campaign.visibility).toLowerCase(), memberCount: m.campaign._count.members,
        })),
      });
    } catch (error) { next(error); }
  });

  app.post('/api/campaigns', authMiddleware, async (req, res, next) => {
    try {
      const name = String(req.body?.name || '').trim();
      if (!validName(name)) { res.status(400).json({ message: 'O nome da partida deve ter entre 2 e 80 caracteres.' }); return; }
      let campaign: { id: string; name: string; code: string } | undefined;
      for (let attempt = 0; attempt < 5 && !campaign; attempt++) {
        try {
          campaign = await prisma.campaign.create({ data: { name, code: newCode(), visibility: 'PRIVATE', creatorId: req.user!.id, members: { create: { userId: req.user!.id, role: 'GM' } } } });
        } catch (e) { if (!isUniqueViolation(e) || attempt === 4) throw e; }
      }
      if (!campaign) throw new Error('Não foi possível gerar o código da partida.');
      res.status(201).json({ campaign: { id: campaign.id, name: campaign.name, code: campaign.code, role: 'GM', visibility: 'private', memberCount: 1 } });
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
      const name = String(req.body?.name || '').trim();
      if (!validName(name)) { res.status(400).json({ message: 'O nome da partida deve ter entre 2 e 80 caracteres.' }); return; }
      if (!await requireGm(req, res, campaignId, 'Apenas o Mestre pode renomear esta campanha.')) return;
      const updated = await prisma.campaign.update({ where: { id: campaignId }, data: { name } });
      res.json({ campaign: { id: updated.id, name: updated.name, code: updated.code } });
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
