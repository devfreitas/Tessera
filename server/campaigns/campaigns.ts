import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { authMiddleware, joinRateLimit } from '../accounts/auth';
import { prisma } from '../core/db';
import { kickUser, notifyArchive, purgeCampaignState, rooms, setRoomSettings, setRoomTheme } from '../table/room';
import { normalizeSettings } from '../../src/shared/settings';
import { applyMapSize } from '../table/resize';
import { DEFAULT_THEME, isThemeId } from '../../src/shared/themes';
import { parseAvatar } from '../../src/shared/avatar';
import { displayName } from '../../src/shared/profile';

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
  if (!membership || membership.role !== 'GM') {
    res.status(403).json({ message });
    return null;
  }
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
        campaigns: memberships.map((m) => ({
          id: m.campaign.id,
          name: m.campaign.name,
          code: m.campaign.code,
          role: m.role,
          visibility: String(m.campaign.visibility).toLowerCase(),
          theme: m.campaign.theme,
          memberCount: m.campaign._count.members,
          settings: normalizeSettings((m.campaign as { settings?: unknown }).settings),
          avatar: m.campaign.avatarData ?? null,
          createdAt: m.campaign.createdAt.toISOString(),
          recap: m.campaign.recap ?? '',
          recapAt: m.campaign.recapAt?.toISOString() ?? null,
          lastSessionAt: m.campaign.lastSessionAt?.toISOString() ?? null,
          lastSessionSecs: m.campaign.lastSessionSecs ?? null,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/campaigns', authMiddleware, async (req, res, next) => {
    try {
      const name = String(req.body?.name || '').trim();
      if (!validName(name)) {
        res.status(400).json({ message: 'O nome da partida deve ter entre 2 e 80 caracteres.' });
        return;
      }
      const theme = req.body?.theme === undefined ? DEFAULT_THEME : req.body.theme;
      if (!isThemeId(theme)) {
        res.status(400).json({ message: 'Tema inválido.' });
        return;
      }
      let campaign: { id: string; name: string; code: string } | undefined;
      for (let attempt = 0; attempt < 5 && !campaign; attempt++) {
        try {
          campaign = await prisma.campaign.create({
            data: {
              name,
              code: newCode(),
              visibility: 'PRIVATE',
              theme,
              creatorId: req.user!.id,
              members: { create: { userId: req.user!.id, role: 'GM' } },
              ...(req.body?.settings !== undefined
                ? ({ settings: normalizeSettings(req.body.settings) } as object)
                : {}),
            },
          });
        } catch (e) {
          if (!isUniqueViolation(e) || attempt === 4) throw e;
        }
      }
      if (!campaign) throw new Error('Não foi possível gerar o código da partida.');
      res.status(201).json({
        campaign: {
          id: campaign.id,
          name: campaign.name,
          code: campaign.code,
          role: 'GM',
          visibility: 'private',
          theme,
          memberCount: 1,
          createdAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/campaigns/join', authMiddleware, joinRateLimit, async (req, res, next) => {
    try {
      const code = String(req.body?.code || '')
        .trim()
        .toUpperCase();
      if (!CODE_RE.test(code)) {
        res.status(400).json({ message: 'Código inválido.' });
        return;
      }
      const campaign = await prisma.campaign.findUnique({ where: { code } });
      if (!campaign) {
        res.status(404).json({ message: 'Nenhuma partida encontrada com esse código.' });
        return;
      }
      const member = await prisma.campaignMember.upsert({
        where: { campaignId_userId: { campaignId: campaign.id, userId: req.user!.id } },
        create: { campaignId: campaign.id, userId: req.user!.id, role: 'PLAYER' },
        update: {},
      });
      res.json({
        campaign: {
          id: campaign.id,
          name: campaign.name,
          code: campaign.code,
          role: member.role,
          visibility: 'private',
        },
      });
    } catch (error) {
      next(error);
    }
  });

  /** em quais das minhas campanhas há sessão aberta agora (selo nos cartões) */
  app.get('/api/campaigns/live', authMiddleware, async (req, res, next) => {
    try {
      const mine = await prisma.campaignMember.findMany({
        where: { userId: req.user!.id },
        select: { campaignId: true },
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json({ live: mine.map((m) => m.campaignId).filter((id) => rooms.get(id)?.sessionActive) });
    } catch (error) {
      next(error);
    }
  });

  /** situação da mesa agora: sessão em andamento e quem está conectado (só para participantes) */
  app.get('/api/campaigns/:id/status', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      if (!(await membershipOf(campaignId, req.user!.id))) {
        res.status(403).json({ message: 'Você não participa desta partida.' });
        return;
      }
      const room = rooms.get(campaignId);
      const online = room ? [...new Set([...room.clients].filter((c) => c.readyState === 1).map((c) => c.userId))] : [];
      res.setHeader('Cache-Control', 'no-store');
      res.json({ live: !!room?.sessionActive, online });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/campaigns/:id/members', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      if (!(await membershipOf(campaignId, req.user!.id))) {
        res.status(403).json({ message: 'Você não participa desta partida.' });
        return;
      }
      const members = await prisma.campaignMember.findMany({
        where: { campaignId },
        include: { user: { select: { id: true, name: true, nickname: true, avatarData: true } } },
      });
      res.json({
        members: members.map((m) => ({
          id: m.user.id,
          name: displayName(m.user),
          avatar: m.user.avatarData,
          role: m.role,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  app.patch('/api/campaigns/:id', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      const data: { name?: string; theme?: string; recap?: string | null; recapAt?: Date | null; settings?: object } =
        {};
      if (req.body?.name !== undefined) {
        const name = String(req.body.name || '').trim();
        if (!validName(name)) {
          res.status(400).json({ message: 'O nome da partida deve ter entre 2 e 80 caracteres.' });
          return;
        }
        data.name = name;
      }
      if (req.body?.theme !== undefined) {
        if (!isThemeId(req.body.theme)) {
          res.status(400).json({ message: 'Tema inválido.' });
          return;
        }
        data.theme = req.body.theme;
      }
      if (req.body?.recap !== undefined) {
        const recap = String(req.body.recap ?? '').trim();
        if (recap.length > RECAP_MAX) {
          res.status(400).json({ message: `O resumo deve ter até ${RECAP_MAX} caracteres.` });
          return;
        }
        data.recap = recap || null;
        data.recapAt = recap ? new Date() : null;
      }
      if (req.body?.settings !== undefined) data.settings = normalizeSettings(req.body.settings);
      if (!data.name && !data.theme && data.recap === undefined && !data.settings) {
        res.status(400).json({ message: 'Nada para atualizar.' });
        return;
      }
      if (!(await requireGm(req, res, campaignId, 'Apenas o Mestre pode alterar esta campanha.'))) return;
      const updated = await prisma.campaign.update({ where: { id: campaignId }, data });
      if (data.theme) setRoomTheme(campaignId, updated.theme); // atualiza a mesa em tempo real
      if (data.settings) {
        const saved = normalizeSettings((updated as { settings?: unknown }).settings);
        setRoomSettings(campaignId, saved);
        // o Mestre pediu para aplicar o tamanho: vale para todos os cenários, abertos ou não
        if (req.body?.applyMap === true) await applyMapSize(campaignId, saved.map?.cols ?? 21, saved.map?.rows ?? 12);
      }
      res.json({
        campaign: {
          id: updated.id,
          name: updated.name,
          code: updated.code,
          theme: updated.theme,
          recap: updated.recap ?? '',
          recapAt: updated.recapAt?.toISOString() ?? null,
          settings: normalizeSettings((updated as { settings?: unknown }).settings),
        },
      });
    } catch (error) {
      next(error);
    }
  });

  /** foto de perfil da campanha (só o Mestre); `avatar: null` remove */
  app.put('/api/campaigns/:id/avatar', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      if (!(await requireGm(req, res, campaignId, 'Apenas o Mestre pode trocar a foto da campanha.'))) return;
      const avatar = parseAvatar(req.body?.avatar);
      if (avatar === undefined) {
        res.status(400).json({ message: 'Use uma imagem JPEG, PNG ou WebP pequena.' });
        return;
      }
      await prisma.campaign.update({ where: { id: campaignId }, data: { avatarData: avatar } });
      res.json({ avatar });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/campaigns/:id/regenerate-code', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      if (!(await requireGm(req, res, campaignId, 'Apenas o Mestre pode gerar um novo código.'))) return;
      let updated: { id: string; code: string } | undefined;
      for (let attempt = 0; attempt < 5 && !updated; attempt++) {
        try {
          updated = await prisma.campaign.update({ where: { id: campaignId }, data: { code: newCode() } });
        } catch (e) {
          if (!isUniqueViolation(e) || attempt === 4) throw e;
        }
      }
      if (!updated) throw new Error('Não foi possível gerar um novo código.');
      res.json({ code: updated.code });
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/campaigns/:id/members/:userId', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      const targetUserId = String(req.params.userId);
      if (!(await requireGm(req, res, campaignId, 'Apenas o Mestre pode remover participantes.'))) return;
      if (targetUserId === req.user!.id) {
        res.status(400).json({ message: 'O Mestre não pode remover a si mesmo.' });
        return;
      }
      await prisma.campaignMember.delete({ where: { campaignId_userId: { campaignId, userId: targetUserId } } });
      kickUser(campaignId, targetUserId); // derruba a conexão em tempo real do participante removido
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/campaigns/:id/leave', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      const membership = await membershipOf(campaignId, req.user!.id);
      if (!membership) {
        res.status(404).json({ message: 'Você não participa desta campanha.' });
        return;
      }
      if (membership.role === 'GM') {
        res.status(400).json({ message: 'O Mestre não pode sair; exclua a campanha se desejar encerrá-la.' });
        return;
      }
      await prisma.campaignMember.delete({ where: { campaignId_userId: { campaignId, userId: req.user!.id } } });
      kickUser(campaignId, req.user!.id);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/campaigns/:id', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      if (!(await requireGm(req, res, campaignId, 'Apenas o Mestre pode excluir esta campanha.'))) return;
      await prisma.campaign.delete({ where: { id: campaignId } });
      await purgeCampaignState(campaignId); // fecha a sala e apaga o estado do tabuleiro (Redis/arquivos)
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  // Arquivo compartilhado da campanha: capítulos do Mestre, personagens e galeria.
  app.get('/api/campaigns/:id/archive', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      const membership = await membershipOf(campaignId, req.user!.id);
      if (!membership) {
        res.status(403).json({ message: 'Você não participa desta campanha.' });
        return;
      }
      const entries = await prisma.campaignArchiveEntry.findMany({
        where: { campaignId },
        include: { author: { select: { id: true, name: true, nickname: true } } },
        orderBy: [{ createdAt: 'desc' }],
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        entries: entries.map((entry) => ({
          id: entry.id,
          kind: entry.kind,
          title: entry.title,
          content: entry.content,
          imageData: entry.imageData,
          authorId: entry.authorId,
          authorName: displayName(entry.author),
          createdAt: entry.createdAt.toISOString(),
          updatedAt: entry.updatedAt.toISOString(),
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/campaigns/:id/archive', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      const membership = await membershipOf(campaignId, req.user!.id);
      if (!membership) {
        res.status(403).json({ message: 'Você não participa desta campanha.' });
        return;
      }
      const kind = String(req.body?.kind || '').toUpperCase();
      const title = String(req.body?.title || '').trim();
      const content = String(req.body?.content || '').trim();
      const imageData = req.body?.imageData == null ? null : String(req.body.imageData);
      if (!['STORY', 'CHARACTER', 'PHOTO'].includes(kind)) {
        res.status(400).json({ message: 'Tipo de conteúdo inválido.' });
        return;
      }
      if (kind === 'STORY' && membership.role !== 'GM') {
        res.status(403).json({ message: 'Apenas o Mestre pode escrever a história da campanha.' });
        return;
      }
      if (title.length < 1 || title.length > 100) {
        res.status(400).json({ message: 'O título deve ter entre 1 e 100 caracteres.' });
        return;
      }
      if (content.length > 12000) {
        res.status(400).json({ message: 'O texto pode ter até 12.000 caracteres.' });
        return;
      }
      if ((kind === 'STORY' || kind === 'CHARACTER') && !content) {
        res.status(400).json({ message: 'Escreva um conteúdo antes de salvar.' });
        return;
      }
      if (imageData && (!/^data:image\/(png|jpeg|webp);base64,/.test(imageData) || imageData.length > 850_000)) {
        res.status(400).json({ message: 'A imagem precisa ser JPEG, PNG ou WebP e ter até aproximadamente 600 KB.' });
        return;
      }
      if (kind === 'PHOTO' && !imageData) {
        res.status(400).json({ message: 'Escolha uma imagem para publicar.' });
        return;
      }
      const entry = await prisma.campaignArchiveEntry.create({
        data: {
          campaignId,
          authorId: req.user!.id,
          kind: kind as 'STORY' | 'CHARACTER' | 'PHOTO',
          title,
          content,
          imageData,
        },
        include: { author: { select: { name: true, nickname: true } } },
      });
      notifyArchive(campaignId);
      res.status(201).json({
        entry: {
          id: entry.id,
          kind: entry.kind,
          title: entry.title,
          content: entry.content,
          imageData: entry.imageData,
          authorId: entry.authorId,
          authorName: displayName(entry.author),
          createdAt: entry.createdAt.toISOString(),
          updatedAt: entry.updatedAt.toISOString(),
        },
      });
    } catch (error) {
      next(error);
    }
  });

  app.patch('/api/campaigns/:id/archive/:entryId', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      const entryId = String(req.params.entryId);
      const membership = await membershipOf(campaignId, req.user!.id);
      if (!membership) {
        res.status(403).json({ message: 'Você não participa desta campanha.' });
        return;
      }
      const existing = await prisma.campaignArchiveEntry.findFirst({ where: { id: entryId, campaignId } });
      if (!existing) {
        res.status(404).json({ message: 'Conteúdo não encontrado.' });
        return;
      }
      if (existing.authorId !== req.user!.id && membership.role !== 'GM') {
        res.status(403).json({ message: 'Você só pode editar conteúdos publicados por você.' });
        return;
      }
      if (existing.kind === 'STORY' && membership.role !== 'GM') {
        res.status(403).json({ message: 'Apenas o Mestre pode editar capítulos da história.' });
        return;
      }
      const title = String(req.body?.title ?? existing.title).trim();
      const content = String(req.body?.content ?? existing.content).trim();
      const imageData =
        req.body?.imageData === undefined
          ? existing.imageData
          : req.body.imageData == null
            ? null
            : String(req.body.imageData);
      if (title.length < 1 || title.length > 100) {
        res.status(400).json({ message: 'O título deve ter entre 1 e 100 caracteres.' });
        return;
      }
      if (content.length > 12000 || (existing.kind !== 'PHOTO' && !content)) {
        res.status(400).json({ message: 'Revise o conteúdo antes de salvar.' });
        return;
      }
      if (imageData && (!/^data:image\/(png|jpeg|webp);base64,/.test(imageData) || imageData.length > 850_000)) {
        res.status(400).json({ message: 'A imagem precisa ser JPEG, PNG ou WebP e ter até aproximadamente 600 KB.' });
        return;
      }
      if (existing.kind === 'PHOTO' && !imageData) {
        res.status(400).json({ message: 'Uma publicação da galeria precisa de uma imagem.' });
        return;
      }
      const entry = await prisma.campaignArchiveEntry.update({
        where: { id: existing.id },
        data: { title, content, imageData },
        include: { author: { select: { name: true, nickname: true } } },
      });
      notifyArchive(campaignId);
      res.json({
        entry: {
          id: entry.id,
          kind: entry.kind,
          title: entry.title,
          content: entry.content,
          imageData: entry.imageData,
          authorId: entry.authorId,
          authorName: displayName(entry.author),
          createdAt: entry.createdAt.toISOString(),
          updatedAt: entry.updatedAt.toISOString(),
        },
      });
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/campaigns/:id/archive/:entryId', authMiddleware, async (req, res, next) => {
    try {
      const campaignId = String(req.params.id);
      const entryId = String(req.params.entryId);
      const membership = await membershipOf(campaignId, req.user!.id);
      if (!membership) {
        res.status(403).json({ message: 'Você não participa desta campanha.' });
        return;
      }
      const entry = await prisma.campaignArchiveEntry.findFirst({ where: { id: entryId, campaignId } });
      if (!entry) {
        res.status(404).json({ message: 'Conteúdo não encontrado.' });
        return;
      }
      if (entry.authorId !== req.user!.id && membership.role !== 'GM') {
        res.status(403).json({ message: 'Você só pode excluir conteúdos publicados por você.' });
        return;
      }
      if (entry.kind === 'STORY' && membership.role !== 'GM') {
        res.status(403).json({ message: 'Apenas o Mestre pode excluir capítulos da história.' });
        return;
      }
      await prisma.campaignArchiveEntry.delete({ where: { id: entry.id } });
      notifyArchive(campaignId);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });
}
