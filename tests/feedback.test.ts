import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

const db = vi.hoisted(() => ({ campaign: { findUnique: vi.fn() }, campaignMember: { findMany: vi.fn() } }));
vi.mock('../server/core/db', () => ({ prisma: db }));

import { registerFeedbackRoutes } from '../server/email/feedback';
import { registerRatePage } from '../server/email/ratePage';
import { mailConfig, sendMail } from '../server/email/mail';
import {
  SESSION_MAIL_COOLDOWN_MS,
  sendSessionFeedback,
  sessionMailNotice,
  sessionParticipants,
} from '../server/email/sessionMail';
import { handle } from '../server/table/handlers';
import { parseFeedback } from '../src/shared/feedback';

const realFetch = globalThis.fetch;
const emailjs = vi.fn();
const bodies = () => emailjs.mock.calls.map((c) => JSON.parse(c[1].body as string));

beforeEach(() => {
  emailjs.mockReset().mockResolvedValue(new Response('OK', { status: 200 }));
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
    String(url).includes('api.emailjs.com') ? emailjs(url, init) : realFetch(url, init),
  );
  vi.stubEnv('EMAILJS_PUBLIC_KEY', 'pub');
  vi.stubEnv('EMAILJS_PRIVATE_KEY', 'priv');
  vi.stubEnv('VITE_EMAILJS_SERVICE_ID1', 'svc1');
  vi.stubEnv('VITE_EMAILJS_TEMPLATE_ID1', 'tpl1');
  vi.stubEnv('EMAILJS_SERVICE_ID_2', 'svc2');
  vi.stubEnv('EMAILJS_TEMPLATE_ID_2', 'tpl2');
  vi.stubEnv('APP_URL', 'https://mesa.exemplo.app/');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('configuração', () => {
  it('separa o modelo pelo final do nome', () => {
    expect(mailConfig('session')).toMatchObject({ serviceId: 'svc1', templateId: 'tpl1' });
    expect(mailConfig('feedback')).toMatchObject({ serviceId: 'svc2', templateId: 'tpl2' });
  });
  it('fica desligado sem as variáveis', async () => {
    vi.stubEnv('EMAILJS_TEMPLATE_ID_2', '');
    expect(mailConfig('feedback')).toBeNull();
    expect((await sendMail('feedback', {})).ok).toBe(false);
    expect(emailjs).not.toHaveBeenCalled();
  });
});

describe('parseFeedback', () => {
  it('valida mensagem e e-mail', () => {
    expect(parseFeedback({ message: 'curta' })).toHaveProperty('error');
    expect(parseFeedback({ message: 'uma mensagem boa', email: 'a@b.com, c@d.com' })).toHaveProperty('error');
    expect(parseFeedback({ message: 'x'.repeat(2001) })).toHaveProperty('error');
    expect(parseFeedback({ name: ' Ana\r\nBcc: x ', message: ' uma mensagem boa ' })).toEqual({
      name: 'Ana Bcc: x',
      email: '',
      message: 'uma mensagem boa',
    });
  });
});

describe('POST /api/feedback', () => {
  let server: Server,
    url = '';
  beforeEach(async () => {
    const app = express();
    app.use(express.json());
    registerFeedbackRoutes(app);
    registerRatePage(app);
    await new Promise<void>((resolve) => {
      server = app.listen(0, resolve);
    });
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/feedback`;
  });
  afterEach(() => {
    server.close();
  });
  const post = (body: unknown) =>
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  it('envia a mensagem pelo modelo 2, sem destinatário vindo do visitante', async () => {
    const res = await post({
      name: 'Ana',
      email: 'ana@exemplo.com',
      message: 'Gostei muito da neblina.',
      to_email: 'vitima@exemplo.com',
    });
    expect(res.status).toBe(204);
    expect(bodies()[0]).toMatchObject({ service_id: 'svc2', template_id: 'tpl2', user_id: 'pub', accessToken: 'priv' });
    expect(bodies()[0].template_params).toMatchObject({
      from_name: 'Ana',
      reply_to: 'ana@exemplo.com',
      message: 'Gostei muito da neblina.',
    });
    expect(bodies()[0].template_params).not.toHaveProperty('to_email');
  }, 10_000);
  it('aceita só a nota das estrelas e a leva na mensagem', async () => {
    expect((await post({ rating: 'perfect', message: '' })).status).toBe(204);
    expect(bodies()[0].template_params).toMatchObject({
      message: 'Nota: 5 de 5 (Épico)',
      title: 'Avaliação 5 de 5 (Épico)',
    });
    expect((await post({ rating: 'inventada', message: '' })).status).toBe(400);
  }, 10_000);
  it('a página da estrela não envia nada só por ser buscada', async () => {
    const res = await fetch(new URL('/avaliar?rate=good', url));
    expect(await res.text()).toContain('Nota 4 de 5 (Bom) registrada');
    expect(await (await fetch(new URL('/avaliar?rate=<script>', url))).text()).not.toContain('<script>"');
    expect(emailjs).not.toHaveBeenCalled();
  });
  it('ignora robôs e recusa mensagem vazia', async () => {
    expect((await post({ message: 'mensagem de robô', website: 'http://spam' })).status).toBe(204);
    expect((await post({ message: '' })).status).toBe(400);
    expect(emailjs).not.toHaveBeenCalled();
  });
  it('avisa quando o EmailJS recusa', async () => {
    emailjs.mockResolvedValue(
      new Response('API access from non-browser environments is currently disabled', { status: 403 }),
    );
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await post({ message: 'uma mensagem boa' })).status).toBe(502);
    log.mockRestore();
  }, 10_000);
});

describe('e-mail de fim de sessão', () => {
  const members = [
    { userId: 'gm', role: 'GM', user: { name: 'Rafael', nickname: 'Rafa', email: 'rafa@exemplo.com' } },
    { userId: 'p1', role: 'PLAYER', user: { name: 'Bia', nickname: null, email: 'bia@exemplo.com' } },
  ];
  beforeEach(() => {
    db.campaign.findUnique.mockResolvedValue({ name: 'A Torre' });
    db.campaignMember.findMany.mockResolvedValue(members);
  });

  it('junta quem saiu antes e quem ainda está na mesa', () => {
    const clients = new Set([{ userId: 'gm' }, { userId: 'p1' }]) as never;
    expect(sessionParticipants({ clients, sessionUsers: new Set(['gm', 'p2']) })).toEqual(['gm', 'p2', 'p1']);
  });
  it('envia um e-mail por membro e respeita o intervalo', async () => {
    const now = Date.UTC(2026, 11, 23, 15);
    await sendSessionFeedback('c1', ['gm', 'p1'], 5400, now);
    expect(bodies().map((b) => b.template_params.to_email)).toEqual(['rafa@exemplo.com', 'bia@exemplo.com']);
    expect(bodies()[0]).toMatchObject({ service_id: 'svc1', template_id: 'tpl1' });
    expect(bodies()[0].template_params).toMatchObject({
      to_name: 'Rafa',
      campaign_name: 'A Torre',
      role: 'Mestre',
      session_date: '23/12/2026',
      session_duration: '1 h 30 min',
      feedback_url: 'https://mesa.exemplo.app/contribuir#feedback',
    });
    await sendSessionFeedback('c1', ['gm', 'p1'], 5400, now + 10_000); // clique repetido
    expect(emailjs).toHaveBeenCalledTimes(2);
    await sendSessionFeedback('c1', ['gm', 'p1'], 5400, now + SESSION_MAIL_COOLDOWN_MS);
    expect(emailjs).toHaveBeenCalledTimes(4);
  }, 20_000);
});

// o caminho inteiro: o Mestre clica em Iniciar e, mais tarde, em Finalizar
describe('botão Finalizar Sessão', () => {
  beforeEach(() => {
    db.campaign.findUnique.mockResolvedValue({ name: 'A Torre' });
    db.campaignMember.findMany.mockResolvedValue([
      { userId: 'so-gm', role: 'GM', user: { name: 'Rafael', nickname: null, email: 'so@exemplo.com' } },
    ]);
  });
  const table = () => {
    const sent: { type: string; msg?: string }[] = [];
    const gm = {
      userId: 'so-gm',
      role: 'GM',
      pidHash: 'h',
      readyState: 1,
      send: (raw: string) => sent.push(JSON.parse(raw)),
    };
    const room = {
      name: 'c1',
      clients: new Set([gm]),
      scenes: [{ id: 's', name: 'S', fog: [], tokens: [] }],
      current: 's',
      tokens: [],
      undo: [],
      sessionActive: false,
    } as never;
    const notices = () => sent.filter((m) => m.type === 'toast').map((m) => m.msg);
    return { gm: gm as never, room, notices };
  };

  it('envia o e-mail e avisa o Mestre', async () => {
    const { gm, room, notices } = table();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2027, 0, 5, 12));
    await handle(room, gm, { type: 'sessionStart' });
    clock.mockReturnValue(Date.UTC(2027, 0, 5, 14));
    await handle(room, gm, { type: 'sessionEnd' });
    clock.mockRestore();
    await vi.waitFor(() => expect(notices()).toEqual(['Pedido de feedback enviado por e-mail a 1 pessoa.']), {
      timeout: 5000,
    });
    expect(bodies()[0].template_params).toMatchObject({ to_email: 'so@exemplo.com', session_duration: '2 h' });
  }, 10_000);

  it('envia mesmo quando a sessão durou poucos segundos', async () => {
    const { gm, room, notices } = table();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2027, 1, 5, 12)); // outro dia: fora do intervalo do teste anterior
    await handle(room, gm, { type: 'sessionStart' });
    clock.mockReturnValue(Date.UTC(2027, 1, 5, 12, 0, 8));
    await handle(room, gm, { type: 'sessionEnd' });
    clock.mockRestore();
    await vi.waitFor(() => expect(notices()[0]).toContain('enviado por e-mail'), { timeout: 5000 });
    expect(bodies()[0].template_params).toMatchObject({ session_duration: '1 min' });
  }, 10_000);

  it('aponta a variável que falta', async () => {
    vi.stubEnv('VITE_EMAILJS_TEMPLATE_ID1', '');
    const result = await sendSessionFeedback('c1', ['so-gm'], 600);
    expect(sessionMailNotice(result)).toContain('EMAILJS_TEMPLATE_ID_1');
  });
});
