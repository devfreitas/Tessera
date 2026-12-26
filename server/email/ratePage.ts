/** destino das estrelas do e-mail: uma confirmação solta, fora do site, que registra a nota */
import type { Express } from 'express';
import { ratingText, toRating } from '../../src/shared/feedback';

// O envio é feito por script: verificadores de e-mail que apenas buscam o link não geram nota.
const SCRIPT = `(function () {
  var box = document.getElementById('msg'), rate = new URLSearchParams(location.search).get('rate');
  if (!rate) return;
  fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: rate }) })
    .then(function (res) {
      if (!res.ok) throw new Error();
      box.textContent = box.dataset.done;
      history.replaceState(null, '', '/avaliar');
    })
    .catch(function () { box.textContent = 'Não foi possível registrar sua nota agora. Clique de novo na estrela daqui a alguns minutos.'; });
})();`;

const page = (text: string, done = '') => `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Tessera</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:#0f1626;color:#f8fafc;font:18px/1.5 system-ui,sans-serif;text-align:center}</style></head>
<body><p id="msg" role="status" data-done="${done}">${text}</p><script src="/avaliar.js"></script></body></html>`;

export function registerRatePage(app: Express): void {
  app.get('/avaliar.js', (_req, res) => {
    res.type('application/javascript').send(SCRIPT);
  });
  app.get('/avaliar', (req, res) => {
    const rating = toRating(req.query.rate);
    res.setHeader('Cache-Control', 'no-store');
    res.send(
      rating
        ? page('Registrando sua nota...', `Nota ${ratingText(rating)} registrada. Obrigado! Pode fechar esta aba.`)
        : page('Obrigado! Pode fechar esta aba.'),
    );
  });
}
