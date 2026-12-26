import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { WebSocketServer } from 'ws';
import type { ClientMsg } from '../src/shared/types';
import helmet from 'helmet';
import { getSessionFromCookieHeader, registerAuthRoutes, startSessionCleanup } from './accounts/auth';
import { registerCampaignRoutes } from './campaigns/campaigns';
import { registerFeedbackRoutes } from './email/feedback';
import { registerRatePage } from './email/ratePage';
import { registerTransferRoutes } from './campaigns/transferRoutes';
import { prisma } from './core/db';
import { DIST_DIR, MAX_ROOMS, PORT } from './core/config';
import { handle } from './table/handlers';
import { sendMacrosTo } from './table/macros';
import { recordSessionEnd } from './campaigns/sessionLog';
import { sendChatHistory, sendHandoutsTo, sendPlayers } from './table/social';
import { allowMessage, hashPid, send, stateMsg } from './table/net';
import { normalizeSettings } from '../src/shared/settings';
import { displayName } from '../src/shared/profile';
import { type Client, type Role, flush, getRoom, rooms } from './table/room';
import { store } from './core/store';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], // o tabuleiro usa style="" inline
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://images.unsplash.com'], // paisagem do fim da página inicial (src/styles/public.css)
        mediaSrc: ["'self'", 'blob:'],
        connectSrc: ["'self'", 'ws:', 'wss:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: null,
      },
    },
  }),
);
registerTransferRoutes(app); // antes do json global: a importação tem limite de corpo próprio
// só as rotas que recebem imagem aceitam corpo grande; o resto da API fica em 32kb
app.use('/api/campaigns/:id/archive', express.json({ limit: '1.5mb' }));
app.use('/api/campaigns/:id/avatar', express.json({ limit: '200kb' }));
app.use('/api/auth/profile', express.json({ limit: '200kb' }));
app.use(express.json({ limit: '32kb' }));
registerAuthRoutes(app);
registerCampaignRoutes(app);
registerFeedbackRoutes(app);
registerRatePage(app);
app.use('/api', (err: unknown, _req: Request, res: Response, next: NextFunction) => {
  console.error('api', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ message: 'Erro interno. Tente novamente.' });
});
app.use(express.static(DIST_DIR));
app.get('/healthz', (_req, res) => {
  res.send('ok');
});
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/ws')) return next();
  res.sendFile(path.join(DIST_DIR, 'index.html'), (err) => {
    if (err) next(err);
  });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 3 * 1024 * 1024 });

wss.on('connection', async (socket, req) => {
  const ws = socket as Client;
  try {
    const origin = req.headers.origin;
    if (origin && new URL(origin).host !== req.headers.host) {
      ws.close(1008, 'Origem não permitida.');
      return;
    }
    const code = String(new URL(req.url || '/', 'http://x').searchParams.get('sala') || '')
      .trim()
      .toUpperCase();
    if (!/^[A-Z0-9]{6,12}$/.test(code)) {
      ws.close(1008, 'Código de partida inválido.');
      return;
    }

    const session = await getSessionFromCookieHeader(req.headers.cookie);
    if (!session) {
      ws.close(1008, 'Autenticação necessária.');
      return;
    }
    const campaign = await prisma.campaign.findUnique({ where: { code } });
    if (!campaign) {
      ws.close(1008, 'Partida não encontrada.');
      return;
    }
    const membership = await prisma.campaignMember.findUnique({
      where: { campaignId_userId: { campaignId: campaign.id, userId: session.user.id } },
    });
    if (!membership) {
      ws.close(1008, 'Você não participa desta partida.');
      return;
    }

    const name: string = campaign.id; // a sala é identificada pelo id da partida
    if (!rooms.has(name) && rooms.size >= MAX_ROOMS) {
      ws.close(1013, 'cheio');
      return;
    }
    ws.userId = session.user.id;
    ws.displayName = displayName(session.user);
    ws.role = membership.role as Role;
    ws.pidHash = hashPid(session.user.id);
    const room = getRoom(name);
    await room.ready;
    room.clients.add(ws);
    if (room.sessionActive) room.sessionUsers?.add(ws.userId);
    room.theme = campaign.theme;
    room.settings = normalizeSettings((campaign as { settings?: unknown }).settings);
    // campanha nova com tamanho padrão escolhido: o primeiro cenário, ainda intocado, já nasce nesse tamanho
    const first = room.scenes[0];
    if (
      room.settings.map &&
      room.scenes.length === 1 &&
      first &&
      !first.cols &&
      !first.tokens.length &&
      !first.fog.length &&
      !room.images.get(first.id)
    ) {
      first.cols = room.settings.map.cols;
      first.rows = room.settings.map.rows;
    }
    send(ws, stateMsg(room, ws));
    send(ws, { type: 'campaign', id: name, userId: ws.userId });
    send(ws, { type: 'theme', theme: campaign.theme });
    send(ws, { type: 'settings', settings: room.settings });
    sendChatHistory(room, ws);
    sendHandoutsTo(room, ws);
    sendMacrosTo(room, ws);
    sendPlayers(room);

    ws.on('message', async (raw) => {
      let m: ClientMsg;
      try {
        m = JSON.parse(raw.toString()) as ClientMsg;
      } catch {
        return;
      }
      if (!m || typeof m.type !== 'string') return;
      if (!allowMessage(ws)) return;
      try {
        await room.ready;
        await handle(room, ws, m);
      } catch (e) {
        console.error('handle', e);
      }
    });
    ws.on('close', async () => {
      room.clients.delete(ws);
      sendPlayers(room);
      if (room.clients.size === 0) {
        await flush(room);
        if (room.clients.size === 0 && rooms.get(name) === room) {
          rooms.delete(name);
          // todos saíram sem finalizar: ainda conta como sessão (só quando a mesa fecha de fato, para quem reconecta não perder o início)
          if (room.sessionActive) await recordSessionEnd(room);
        }
      }
    });
  } catch (error) {
    console.error('websocket connection', error);
    ws.close(1011, 'Falha ao conectar à partida.');
  }
});
setInterval(
  () =>
    wss.clients.forEach((c) => {
      if (c.readyState === 1) c.ping();
    }),
  30_000,
);

startSessionCleanup();
server.listen(PORT, () =>
  console.log(`RPG Board na porta ${PORT} | armazenamento de tabuleiro: ${store.kind} | autenticação: PostgreSQL`),
);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    try {
      await Promise.all([...rooms.values()].map(flush));
      await prisma.$disconnect();
    } finally {
      server.close(() => process.exit(0));
    }
  });
}
