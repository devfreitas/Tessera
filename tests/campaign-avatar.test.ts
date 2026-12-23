import type { AddressInfo } from 'node:net';
import express, { type NextFunction, type Request, type Response } from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AVATAR_MAX_CHARS, parseAvatar } from '../src/shared/avatar';

const db = vi.hoisted(() => ({
  campaignMember: { findUnique: vi.fn() },
  campaign: { update: vi.fn() },
  campaignArchiveEntry: { aggregate: vi.fn() },
}));
vi.mock('../server/db', () => ({ prisma: db }));
vi.mock('../server/auth', () => ({
  authMiddleware: (req: Request, _res: Response, next: NextFunction) => { req.user = { id: 'u1' } as Request['user']; next(); },
  joinRateLimit: (_req: Request, _res: Response, next: NextFunction) => next(),
}));
const { registerCampaignRoutes } = await import('../server/campaigns');

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('parseAvatar', () => {
  it('aceita JPEG, PNG e WebP em data URL', () => {
    for (const type of ['jpeg', 'png', 'webp']) expect(parseAvatar(`data:image/${type};base64,AAAA`)).toBe(`data:image/${type};base64,AAAA`);
  });
  it('null remove a foto', () => expect(parseAvatar(null)).toBeNull());
  it('recusa outros formatos, endereços externos e valores ausentes', () => {
    for (const bad of [undefined, '', 12, {}, 'https://exemplo.com/a.png', 'data:image/svg+xml;base64,AAAA', 'data:text/html;base64,AAAA', `${PNG}" onerror="x`]) {
      expect(parseAvatar(bad)).toBeUndefined();
    }
  });
  it('recusa imagem acima do limite', () => {
    expect(parseAvatar(`data:image/png;base64,${'A'.repeat(AVATAR_MAX_CHARS)}`)).toBeUndefined();
  });
});

describe('rotas da foto e da versão do arquivo', () => {
  let base = '';
  let close = () => {};
  beforeAll(async () => {
    const app = express();
    app.use(express.json({ limit: '200kb' }));
    registerCampaignRoutes(app);
    const server = app.listen(0);
    await new Promise<void>(resolve => server.once('listening', () => resolve()));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    close = () => { server.close(); };
  });
  afterAll(() => close());
  beforeEach(() => vi.clearAllMocks());

  const put = (body: unknown) => fetch(`${base}/api/campaigns/c1/avatar`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  it('o Mestre salva e remove a foto', async () => {
    db.campaignMember.findUnique.mockResolvedValue({ role: 'GM' });
    expect((await put({ avatar: PNG })).status).toBe(200);
    expect(db.campaign.update).toHaveBeenLastCalledWith({ where: { id: 'c1' }, data: { avatarData: PNG } });
    expect((await put({ avatar: null })).status).toBe(200);
    expect(db.campaign.update).toHaveBeenLastCalledWith({ where: { id: 'c1' }, data: { avatarData: null } });
  });
  it('jogador e não participante recebem 403 e nada é gravado', async () => {
    for (const membership of [{ role: 'PLAYER' }, null]) {
      db.campaignMember.findUnique.mockResolvedValue(membership);
      expect((await put({ avatar: PNG })).status).toBe(403);
    }
    expect(db.campaign.update).not.toHaveBeenCalled();
  });
  it('imagem inválida ou pedido vazio recebem 400', async () => {
    db.campaignMember.findUnique.mockResolvedValue({ role: 'GM' });
    for (const body of [{ avatar: 'https://exemplo.com/a.png' }, {}]) expect((await put(body)).status).toBe(400);
    expect(db.campaign.update).not.toHaveBeenCalled();
  });
  it('a versão muda com a quantidade e a data das publicações', async () => {
    db.campaignMember.findUnique.mockResolvedValue({ role: 'PLAYER' });
    db.campaignArchiveEntry.aggregate.mockResolvedValue({ _count: { _all: 3 }, _max: { updatedAt: new Date(1000) } });
    const res = await fetch(`${base}/api/campaigns/c1/archive/version`);
    expect(await res.json()).toEqual({ version: '3:1000' });
    expect(res.headers.get('cache-control')).toBe('no-store');
    db.campaignArchiveEntry.aggregate.mockResolvedValue({ _count: { _all: 0 }, _max: { updatedAt: null } });
    expect(await (await fetch(`${base}/api/campaigns/c1/archive/version`)).json()).toEqual({ version: '0:0' });
  });
  it('quem não participa não vê a versão', async () => {
    db.campaignMember.findUnique.mockResolvedValue(null);
    expect((await fetch(`${base}/api/campaigns/c1/archive/version`)).status).toBe(403);
    expect(db.campaignArchiveEntry.aggregate).not.toHaveBeenCalled();
  });
});
