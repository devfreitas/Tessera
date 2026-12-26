import React from 'react';
import { THEMES } from '../../shared/themes';

interface Props {
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}

/** Escolha do tema visual da campanha, com prévia de cores. */
export const ThemePicker: React.FC<Props> = ({ value, onChange, disabled }) => (
  <div className="tp-themepick" role="radiogroup" aria-label="Tema da campanha">
    {THEMES.map((t) => {
      const on = t.id === value;
      return (
        <button
          key={t.id}
          type="button"
          role="radio"
          aria-checked={on}
          disabled={disabled}
          className={`tp-theme ${on ? 'sel' : ''}`}
          onClick={() => onChange(t.id)}
        >
          <span className="pv" style={{ background: t.swatch[0], borderColor: t.swatch[1] }} aria-hidden="true">
            <i style={{ background: t.swatch[1] }} />
            <b style={{ background: t.swatch[2] }} />
            <u style={{ background: t.swatch[3] }} />
          </span>
          <span className="tx">
            <strong>{t.label}</strong>
            <small>{t.tagline}</small>
          </span>
        </button>
      );
    })}
  </div>
);
