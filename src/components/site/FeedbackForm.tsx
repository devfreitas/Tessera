import React, { useEffect, useRef, useState } from 'react';
import { FEEDBACK_MAX, FEEDBACK_MIN, FEEDBACK_NAME_MAX, parseFeedback } from '../../shared/feedback';

export interface Viewer {
  name: string;
  email: string;
}

export const FeedbackForm: React.FC<{ viewer?: Viewer | null }> = ({ viewer }) => {
  const [name, setName] = useState(viewer?.name.slice(0, FEEDBACK_NAME_MAX) ?? '');
  const [email, setEmail] = useState(viewer?.email ?? '');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const section = useRef<HTMLElement>(null);

  // o link do e-mail de fim de partida chega em /contribuir#feedback, antes de o conteúdo existir
  useEffect(() => {
    if (location.hash === '#feedback') section.current?.scrollIntoView({ block: 'start' });
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseFeedback({ name, email, message });
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    setError('');
    setStatus('sending');
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...parsed, website }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(data?.message || 'Não foi possível enviar agora. Tente novamente em alguns minutos.');
      }
      setMessage('');
      setStatus('sent');
    } catch (e) {
      // fetch sem rede lança TypeError com texto técnico do navegador
      setError(
        e instanceof TypeError
          ? 'Sem conexão com o servidor. Verifique a sua internet e tente de novo.'
          : (e as Error).message,
      );
      setStatus('idle');
    }
  };

  return (
    <section id="feedback" ref={section} className="tl-feedback" aria-labelledby="feedback-titulo">
      <h2 id="feedback-titulo">Conte o que achou</h2>
      <p>A sua mensagem vai direto para quem cuida do Tessera.</p>
      {status === 'sent' ? (
        <div className="tl-form-done" role="status">
          <p>Feedback enviado. Obrigado por ajudar a melhorar a mesa.</p>
          <button type="button" className="tl-btn line sm" onClick={() => setStatus('idle')}>
            Escrever outra mensagem
          </button>
        </div>
      ) : (
        <form className="tl-form" onSubmit={submit} noValidate>
          <div className="tl-form-row">
            <label>
              <span>
                Nome <em>(opcional)</em>
              </span>
              <input
                type="text"
                name="name"
                autoComplete="name"
                maxLength={FEEDBACK_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              <span>
                E-mail <em>(opcional, para resposta)</em>
              </span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          </div>
          <label>
            Seu feedback
            <textarea
              name="message"
              rows={6}
              required
              minLength={FEEDBACK_MIN}
              maxLength={FEEDBACK_MAX}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              aria-describedby="feedback-contagem"
            />
          </label>
          <small id="feedback-contagem">
            {message.length} de {FEEDBACK_MAX} caracteres
          </small>
          <input
            className="tl-form-trap"
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
          {error && (
            <p className="tl-form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="tl-btn fill" disabled={status === 'sending'}>
            {status === 'sending' ? 'Enviando...' : 'Enviar feedback'}
          </button>
        </form>
      )}
    </section>
  );
};
