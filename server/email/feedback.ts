/** formulário de feedback do site: a mensagem vai por e-mail para o responsável pela instância */
import type { Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import { parseFeedback, ratingText } from '../../src/shared/feedback';
import { mailConfig, sendMail } from './mail';

const tooMany = { message: 'Você já enviou várias mensagens. Aguarde um pouco antes de enviar outra.' };

/** por visitante */
const perVisitor = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipFailedRequests: true,
  message: tooMany,
});
/** somando todos: a cota mensal do EmailJS é pequena */
const overall = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 20,
  standardHeaders: false,
  legacyHeaders: false,
  skipFailedRequests: true,
  keyGenerator: () => 'feedback',
  message: tooMany,
});

export function registerFeedbackRoutes(app: Express): void {
  app.post('/api/feedback', perVisitor, overall, async (req, res, next) => {
    try {
      // campo invisível: só robôs preenchem. Fingimos sucesso e não enviamos nada.
      if (req.body?.website) {
        res.status(204).end();
        return;
      }
      const parsed = parseFeedback(req.body);
      if ('error' in parsed) {
        res.status(400).json({ message: parsed.error });
        return;
      }
      if (!mailConfig('feedback')) {
        res.status(503).json({ message: 'O envio de feedback não está configurado nesta instância.' });
        return;
      }

      const { name, email, rating } = parsed;
      // a nota vai dentro da mensagem: o modelo 2 não precisa mudar
      const message = rating
        ? `Nota: ${ratingText(rating)}${parsed.message ? `\n\n${parsed.message}` : ''}`
        : parsed.message;
      const from = name || 'Visitante';
      const { ok: sent } = await sendMail('feedback', {
        from_name: from,
        name: from,
        from_email: email,
        email,
        reply_to: email,
        message,
        title: rating ? `Avaliação ${ratingText(rating)}` : 'Feedback pelo site',
        rating: rating ? ratingText(rating) : '',
        time: new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
      });
      if (!sent) {
        res.status(502).json({ message: 'Não foi possível enviar agora. Tente novamente em alguns minutos.' });
        return;
      }
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });
}
