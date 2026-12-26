/** janela "Entrar com código" */
import React, { FormEvent, useState } from 'react';

interface Props {
  busy: boolean;
  onJoin: (code: string) => Promise<void>;
  onClose: () => void;
}

export const JoinCampaignModal: React.FC<Props> = ({ busy, onJoin, onClose }) => {
  const [code, setCode] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    await onJoin(code.trim().toUpperCase());
    onClose();
  };

  return (
    <div className="tp-modal-back" onClick={() => !busy && onClose()}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="tp-modal">
        <form onSubmit={submit}>
          <div className="hd">
            <h2>Entrar com código</h2>
            <button type="button" onClick={onClose} disabled={busy} aria-label="Fechar">
              ×
            </button>
          </div>
          <p className="lead">Digite o código de convite enviado pelo Mestre da mesa.</p>
          <label className="tp-field">
            <span>Código da sala</span>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="EX.: A7K9P2QX"
              minLength={6}
              maxLength={12}
              required
              autoFocus
              disabled={busy}
              className="tp-input tp-code-input"
            />
          </label>
          <div className="tp-modal-actions">
            <button type="button" className="tp-btn ghost" onClick={onClose} disabled={busy}>
              Cancelar
            </button>
            <button type="submit" className="tp-btn primary" disabled={busy || code.trim().length < 6}>
              {busy ? 'Verificando…' : 'Entrar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
