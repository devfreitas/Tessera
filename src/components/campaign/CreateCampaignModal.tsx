/** janela "Nova campanha" */
import React, { FormEvent, useState } from 'react';
import { MAP_PRESETS } from '../../shared/constants';
import { DEFAULT_THEME } from '../../shared/themes';
import { ThemePicker } from './ThemePicker';

interface Props {
  busy: boolean;
  onCreate: (name: string, theme: string, map?: { cols: number; rows: number }) => Promise<void>;
  onClose: () => void;
}

export const CreateCampaignModal: React.FC<Props> = ({ busy, onCreate, onClose }) => {
  const [name, setName] = useState('');
  const [theme, setTheme] = useState<string>(DEFAULT_THEME);
  const [map, setMap] = useState<string>('21x12');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const [cols, rows] = map.split('x').map(Number);
    await onCreate(name.trim(), theme, cols === 21 ? undefined : { cols, rows });
    onClose();
  };

  return (
    <div className="tp-modal-back" onClick={() => !busy && onClose()}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="tp-modal">
        <form onSubmit={submit}>
          <div className="hd">
            <h2>Nova campanha</h2>
            <button type="button" onClick={onClose} disabled={busy} aria-label="Fechar">
              ×
            </button>
          </div>
          <p className="lead">
            Um tabuleiro privado será criado, com um código para convidar seus jogadores. O tema pode ser trocado
            depois.
          </p>
          <label className="tp-field">
            <span>Nome da campanha</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: As Cinzas de Valdris"
              minLength={2}
              maxLength={80}
              required
              autoFocus
              disabled={busy}
              className="tp-input"
            />
          </label>
          <div className="tp-field">
            <span>Tema visual</span>
            <ThemePicker value={theme} onChange={setTheme} disabled={busy} />
          </div>
          <label className="tp-field">
            <span>Tamanho do mapa</span>
            <select value={map} onChange={(e) => setMap(e.target.value)} disabled={busy} className="tp-input">
              {MAP_PRESETS.map((m) => (
                <option key={m.key} value={`${m.cols}x${m.rows}`}>
                  {m.label} ({m.cols} × {m.rows}) - {m.hint}
                </option>
              ))}
            </select>
          </label>
          <div className="tp-modal-actions">
            <button type="button" className="tp-btn ghost" onClick={onClose} disabled={busy}>
              Cancelar
            </button>
            <button type="submit" className="tp-btn primary" disabled={busy || name.trim().length < 2}>
              {busy ? 'Criando…' : 'Criar campanha'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
