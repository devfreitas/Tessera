import crypto from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { parseAvatar } from '../../src/shared/avatar';
import { NICKNAME_MAX, NICKNAME_MIN, displayName, parseNickname } from '../../src/shared/profile';
import { prisma } from '../core/db';

const COOKIE = 'rpg_session';
const SESSION_DAYS = 30;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (process.env.NODE_ENV === 'production' && (!SESSION_SECRET || SESSION_SECRET.length < 32)) {
  throw new Error('SESSION_SECRET precisa ter pelo menos 32 caracteres em produção.');
}

export interface AuthUser {
  id: string;
  name: string;
  nickname: string | null;
  email: string;
  emailVerified: Date | null;
  passwordHash: string;
}
/** `name` é o nome exibido (apelido, se houver); `fullName` é o do cadastro */
interface PublicUser {
  id: string;
  name: string;
  fullName: string;
  nickname: string;
  avatar: string | null;
  email: string;
  emailVerified: boolean;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
    sessionId?: string;
  }
}

// ---------- limite de tentativas ----------
const tooMany = { message: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' };

/** login e cadastro: 12 falhas por IP a cada 15 min (acertos não contam) */
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: tooMany,
});

/** entrar em partida por código: os códigos têm 32 bits, então barramos tentativa e erro */
export const joinRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
});

// ---------- senhas e sessões ----------
const derivePassword = (password: string, salt: string) =>
  new Promise<string>((resolve, reject) =>
    crypto.scrypt(password, salt + (process.env.PASSWORD_PEPPER || ''), 64, (e, key) =>
      e ? reject(e) : resolve(key.toString('hex')),
    ),
  );

const makePasswordHash = async (password: string) => {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${await derivePassword(password, salt)}`;
};

const verifyPassword = async (password: string, stored: string | null | undefined) => {
  const [salt, expected] = String(stored || '').split(':');
  if (!salt || !expected) return false;
  const a = Buffer.from(expected),
    b = Buffer.from(await derivePassword(password, salt));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const hash = (value: string) =>
  crypto
    .createHmac('sha256', SESSION_SECRET || 'local-development-session-secret')
    .update(value)
    .digest('hex');
const randomToken = () => crypto.randomBytes(32).toString('base64url');
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: SESSION_DAYS * 86400000,
} as const;

const parseCookies = (header: string | undefined): Record<string, string> =>
  Object.fromEntries(
    String(header || '')
      .split(';')
      .map((v) => v.trim())
      .filter(Boolean)
      .map((v) => {
        const i = v.indexOf('=');
        let value = v.slice(i + 1);
        try {
          value = decodeURIComponent(value);
        } catch {
          /* cookie malformado: usa o valor cru */
        }
        return [v.slice(0, i), value];
      }),
  );

async function createSession(userId: string, res: Response): Promise<void> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await prisma.session.create({ data: { userId, tokenHash: hash(token), expiresAt } });
  res.cookie(COOKIE, token, cookieOptions);
}

export async function getSessionFromCookieHeader(
  header: string | undefined,
): Promise<{ id: string; user: AuthUser } | null> {
  const token = parseCookies(header)[COOKIE];
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hash(token) },
    include: {
      user: { select: { id: true, name: true, nickname: true, email: true, emailVerified: true, passwordHash: true } },
    },
  });
  if (!session) return null;
  if (session.expiresAt <= new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  return { id: session.id, user: session.user as AuthUser };
}

/** apaga sessões vencidas que ninguém tentou reutilizar; roda ao subir e a cada hora */
export function startSessionCleanup(): void {
  const run = () => {
    prisma.session
      .deleteMany({ where: { expiresAt: { lte: new Date() } } })
      .catch((e) => console.error('limpeza de sessões', (e as Error).message));
  };
  run();
  setInterval(run, 60 * 60 * 1000).unref();
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const session = await getSessionFromCookieHeader(req.headers.cookie);
    if (!session) {
      res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Faça login para continuar.' });
      return;
    }
    req.user = session.user;
    req.sessionId = session.id;
    next();
  } catch (error) {
    next(error);
  }
}

const safeUser = async (user: AuthUser): Promise<PublicUser> => {
  const stored = await prisma.user.findUnique({ where: { id: user.id }, select: { avatarData: true } });
  return {
    id: user.id,
    name: displayName(user),
    fullName: user.name,
    nickname: user.nickname ?? '',
    avatar: stored?.avatarData ?? null,
    email: user.email,
    emailVerified: !!user.emailVerified,
  };
};

// ---------- rotas ----------
export function registerAuthRoutes(app: Express): void {
  app.post('/api/auth/signup', authRateLimit, async (req, res, next) => {
    try {
      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '')
        .trim()
        .toLowerCase();
      const password = String(req.body?.password || '');
      if (name.length < 2 || name.length > 60) {
        res.status(400).json({ message: 'O nome deve ter entre 2 e 60 caracteres.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        res.status(400).json({ message: 'Informe um e-mail válido.' });
        return;
      }
      if (password.length < 10 || password.length > 128) {
        res.status(400).json({ message: 'A senha deve ter entre 10 e 128 caracteres.' });
        return;
      }
      if (await prisma.user.findUnique({ where: { email } })) {
        res.status(409).json({ message: 'Este e-mail já está cadastrado.' });
        return;
      }
      const user = (await prisma.user.create({
        data: { name, email, passwordHash: await makePasswordHash(password) },
      })) as AuthUser;
      await createSession(user.id, res);
      res.status(201).json({ user: await safeUser(user) });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/auth/signin', authRateLimit, async (req, res, next) => {
    try {
      const email = String(req.body?.email || '')
        .trim()
        .toLowerCase();
      const password = String(req.body?.password || '');
      const user = (await prisma.user.findUnique({ where: { email } })) as AuthUser | null;
      const valid = user && password.length <= 128 ? await verifyPassword(password, user.passwordHash) : false;
      if (!user || !valid) {
        res.status(401).json({ message: 'E-mail ou senha incorretos.' });
        return;
      }
      await createSession(user.id, res);
      res.json({ user: await safeUser(user) });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/auth/logout', authMiddleware, async (req, res, next) => {
    try {
      await prisma.session.delete({ where: { id: req.sessionId } });
      res.clearCookie(COOKIE, { ...cookieOptions, maxAge: undefined });
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/auth/me', authMiddleware, async (req, res, next) => {
    try {
      res.json({ user: await safeUser(req.user!) });
    } catch (error) {
      next(error);
    }
  });

  /** perfil: apelido e foto. Só altera a própria conta; campo ausente fica como está. */
  app.patch('/api/auth/profile', authMiddleware, async (req, res, next) => {
    try {
      const data: { nickname?: string | null; avatarData?: string | null } = {};
      if (req.body?.nickname !== undefined) {
        const nickname = parseNickname(req.body.nickname);
        if (nickname === undefined) {
          res.status(400).json({ message: `O apelido deve ter entre ${NICKNAME_MIN} e ${NICKNAME_MAX} caracteres.` });
          return;
        }
        data.nickname = nickname;
      }
      if (req.body?.avatar !== undefined) {
        const avatar = parseAvatar(req.body.avatar);
        if (avatar === undefined) {
          res.status(400).json({ message: 'Use uma imagem JPEG, PNG ou WebP pequena.' });
          return;
        }
        data.avatarData = avatar;
      }
      if (!Object.keys(data).length) {
        res.status(400).json({ message: 'Nada para atualizar.' });
        return;
      }
      await prisma.user.update({ where: { id: req.user!.id }, data });
      res.json({
        user: await safeUser({
          ...req.user!,
          nickname: data.nickname !== undefined ? data.nickname : req.user!.nickname,
        }),
      });
    } catch (error) {
      next(error);
    }
  });
}
