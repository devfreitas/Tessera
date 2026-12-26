import crypto from 'node:crypto';
import express, { type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authMiddleware } from '../accounts/auth';
import { prisma } from '../core/db';
import { purgeCampaignState, readCampaignState, writeCampaignState } from '../table/room';
import { IMPORT_LIMIT, buildExport, sanitizeImport } from './transfer';

const IMPORT_PATH = '/api/campaigns/import';
const newCode = () => crypto.randomBytes(4).toString('hex').toUpperCase();

const importLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Muitas importações. Tente novamente mais tarde.' },
});

/** deve ser registrada ANTES do express.json global (a importação tem limite de corpo próprio) */
export function registerTransferRoutes(app: Express): void {
  app.get('/api/campaigns/:id/export', authMiddleware, async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const m = await prisma.campaignMember.findUnique({
        where: { campaignId_userId: { campaignId: id, userId: req.user!.id } },
        include: { campaign: true },
      });
      if (!m || m.role !== 'GM') {
        res.status(403).json({ message: 'Só o Mestre pode exportar a campanha.' });
        return;
      }
      const snap = await readCampaignState(id);
      const { images, ...state } = snap;
      res.setHeader('Cache-Control', 'no-store');
      res.json(buildExport(state, m.campaign.name, m.campaign.theme, images));
    } catch (e) {
      next(e);
    }
  });

  app.post(IMPORT_PATH, authMiddleware, importLimit, express.json({ limit: IMPORT_LIMIT }), async (req, res, next) => {
    let imported;
    try {
      imported = sanitizeImport(req.body);
    } catch (e) {
      res.status(400).json({ message: (e as Error).message });
      return;
    }
    try {
      let campaign: { id: string; name: string; code: string } | undefined;
      for (let attempt = 0; attempt < 5 && !campaign; attempt++) {
        try {
          campaign = await prisma.campaign.create({
            data: {
              name: imported.name,
              code: newCode(),
              visibility: 'PRIVATE',
              theme: imported.theme,
              creatorId: req.user!.id,
              members: { create: { userId: req.user!.id, role: 'GM' } },
            },
            select: { id: true, name: true, code: true },
          });
        } catch (e) {
          if ((e as { code?: string }).code !== 'P2002' || attempt === 4) throw e;
        }
      }
      if (!campaign) throw new Error('Não foi possível gerar o código da partida.');
      try {
        const { scenes, current, handouts, sheets, images } = imported;
        await writeCampaignState(campaign.id, { scenes, current, handouts, sheets }, images);
      } catch (e) {
        await purgeCampaignState(campaign.id);
        await prisma.campaign.delete({ where: { id: campaign.id } });
        throw e;
      }
      res.status(201).json({
        campaign: {
          id: campaign.id,
          name: campaign.name,
          code: campaign.code,
          role: 'GM',
          visibility: 'private',
          theme: imported.theme,
          memberCount: 1,
          createdAt: new Date().toISOString(),
        },
      });
    } catch (e) {
      next(e);
    }
  });
}
