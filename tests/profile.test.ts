import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { displayName, parseNickname } from '../src/shared/profile';

const db = vi.hoisted(() => ({
  session: { findUnique: vi.fn() },
  user: { findUnique: vi.fn(), update: vi.fn() },
}));
vi.mock('../server/core/db', () => ({ prisma: db }));
const { registerAuthRoutes } = await import('../server/accounts/auth');

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const user = {
  id: 'u1',
  name: 'Rafael de Freitas',
  nickname: null as string | null,
  email: 'r@exemplo.com',
  emailVerified: null,
  passwordHash: 'x:y',
};

describe('apelido', () => {
  it('vale no lugar do nome quando existe', () => {
    expect(displayName(user)).toBe('Rafael de Freitas');
    expect(displayName({ name: 'Rafael', nickname: 'Rafa' })).toBe('Rafa');
  });
  it('é limpo, limitado e pode ser apagado', () => {
    expect(parseNickname('  Mestre\u0000   Rafa\u202e ')).toBe('Mestre Rafa');
    expect(parseNickname('   ')).toBeNull();
    expect(parseNickname(null)).toBeNull();
    for (const bad of ['a', 'x'.repeat(41), 12, {}, undefined]) expect(parseNickname(bad)).toBeUndefined();
  });
});

describe('rota do perfil', () => {
  let base = '';
  let close = () => {};
  beforeAll(async () => {
    const app = express();
    app.use(express.json({ limit: '200kb' }));
    registerAuthRoutes(app);
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    close = () => {
      server.close();
    };
  });
  afterAll(() => close());
  beforeEach(() => {
    vi.clearAllMocks();
    db.session.findUnique.mockResolvedValue({ id: 's1', expiresAt: new Date(Date.now() + 60_000), user });
    db.user.findUnique.mockResolvedValue({ avatarData: null });
  });

  const patch = (body: unknown, cookie = 'rpg_session=t') =>
    fetch(`${base}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', cookie },
      body: JSON.stringify(body),
    });

  it('salva apelido e foto apenas na própria conta, mesmo que o pedido tente outra', async () => {
    const res = await patch({ nickname: 'Rafa', avatar: PNG, id: 'outro', email: 'x@y.com' });
    expect(res.status).toBe(200);
    expect(db.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { nickname: 'Rafa', avatarData: PNG } });
    const body = (await res.json()) as { user: Record<string, unknown> };
    expect(body.user).toMatchObject({ name: 'Rafa', fullName: 'Rafael de Freitas', nickname: 'Rafa' });
    expect(body.user.passwordHash).toBeUndefined();
  });
  it('sem sessão não altera nada', async () => {
    expect((await patch({ nickname: 'Rafa' }, '')).status).toBe(401);
    expect(db.user.update).not.toHaveBeenCalled();
  });
  it('recusa apelido ou imagem inválidos e pedido vazio', async () => {
    for (const body of [{ nickname: 'a' }, { avatar: 'https://exemplo.com/a.png' }, {}])
      expect((await patch(body)).status).toBe(400);
    expect(db.user.update).not.toHaveBeenCalled();
  });
});
