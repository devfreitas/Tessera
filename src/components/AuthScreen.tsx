import React, { FormEvent, useMemo, useState } from 'react';
import { ArrowRight, TriangleAlert } from 'lucide';
import { Icon } from './Icon';
import { FogBackground } from './FogBackground';
import { TesseraLogo } from './TesseraLogo';
import './portal.css';

export interface AuthPayload {
  mode: 'signin' | 'signup';
  name?: string;
  email: string;
  password: string;
}

interface AuthScreenProps {
  initialMode?: 'signin' | 'signup';
  inviteCode?: string | null;
  onBackToLanding?: () => void;
  onSubmit: (payload: AuthPayload) => Promise<void>;
  busy: boolean;
  externalError: string;
  onClearError: () => void;
}

const EyeIcon: React.FC<{ off?: boolean }> = ({ off }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {off ? (
      <>
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <path d="M1 1l22 22" />
      </>
    ) : (
      <>
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </>
    )}
  </svg>
);

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoComplete: string;
  disabled: boolean;
  minLength?: number;
}

const PasswordField: React.FC<PasswordFieldProps> = ({ id, label, value, onChange, placeholder, autoComplete, disabled, minLength }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="tp-field">
      <label htmlFor={id}>{label}</label>
      <div className="tp-pw">
        <input
          id={id}
          className="tp-input"
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={128}
          required
          disabled={disabled}
        />
        <button type="button" className="tp-eye" onClick={() => setVisible(v => !v)} aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}>
          <EyeIcon off={visible} />
        </button>
      </div>
    </div>
  );
};

export const AuthScreen: React.FC<AuthScreenProps> = ({
  initialMode = 'signin', inviteCode, onBackToLanding, onSubmit, busy, externalError, onClearError,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState('');

  React.useEffect(() => { setMode(initialMode); }, [initialMode]);

  const checks = useMemo(() => ({
    length: password.length >= 10 && password.length <= 128,
    mixed: /[A-Za-zÀ-ÿ]/.test(password) && /[\d\W_]/.test(password),
    match: confirmPassword.length > 0 && password === confirmPassword,
  }), [password, confirmPassword]);

  const displayError = localError || externalError;

  const switchMode = (next: 'signin' | 'signup') => {
    if (next === mode) return;
    setMode(next); setLocalError(''); onClearError(); setConfirmPassword('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(''); onClearError();
    const trimmedName = name.trim();
    if (mode === 'signup') {
      if (trimmedName.length < 2 || trimmedName.length > 60) { setLocalError('Informe um nome entre 2 e 60 caracteres.'); return; }
      if (!checks.length) { setLocalError('A senha precisa ter entre 10 e 128 caracteres.'); return; }
      if (password !== confirmPassword) { setLocalError('As senhas digitadas não coincidem.'); return; }
    }
    await onSubmit({ mode, name: mode === 'signup' ? trimmedName : undefined, email: email.trim(), password });
  };

  const signin = mode === 'signin';

  return (
    <div className="tessera-portal tp-root tp-site">
      <FogBackground />

      <header className="tp-nav">
        <a href="/" onClick={e => { if (onBackToLanding) { e.preventDefault(); onBackToLanding(); } }} aria-label="Tessera — início">
          <TesseraLogo size="sm" />
        </a>
        {onBackToLanding && (
          <button type="button" className="tp-backbtn" onClick={onBackToLanding} disabled={busy}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>Voltar ao início</button>
        )}
      </header>

      <main>
        <div className="tp-auth-wrap">
        <section className="tp-card tp-rise" aria-labelledby="tp-auth-title">
          <div className="tp-seg" data-mode={mode} role="group" aria-label="Entrar ou criar conta">
            <button type="button" aria-pressed={signin} onClick={() => switchMode('signin')} disabled={busy}>Entrar</button>
            <button type="button" aria-pressed={!signin} onClick={() => switchMode('signup')} disabled={busy}>Criar conta</button>
          </div>

          <div key={mode} className="tp-form-wrap">
            <h1 id="tp-auth-title">{signin ? 'Bem-vindo de volta' : 'Crie sua conta'}</h1>
            <p className="lead">{signin ? 'Entre para continuar suas campanhas.' : 'Leva menos de um minuto. Sem complicação.'}</p>
            {inviteCode && <div className="tp-invite"><span className="tp-eyebrow">Convite · {inviteCode}</span></div>}

            <form className="tp-form" onSubmit={handleSubmit} noValidate>
              {!signin && (
                <div className="tp-field">
                  <label htmlFor="ts-name">Nome</label>
                  <input id="ts-name" className="tp-input" type="text" value={name} onChange={e => setName(e.target.value)}
                    placeholder="Como você será chamado na mesa" autoComplete="name" minLength={2} maxLength={60} required disabled={busy} />
                </div>
              )}

              <div className="tp-field">
                <label htmlFor="ts-email">E-mail</label>
                <input id="ts-email" className="tp-input" type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="voce@exemplo.com" autoComplete="email" required disabled={busy} />
              </div>

              <PasswordField id="ts-password" label="Senha" value={password} onChange={setPassword} disabled={busy}
                placeholder={signin ? 'Sua senha' : 'Mínimo de 10 caracteres'} autoComplete={signin ? 'current-password' : 'new-password'} minLength={10} />

              {!signin && (
                <>
                  <PasswordField id="ts-confirm-password" label="Confirmar senha" value={confirmPassword} onChange={setConfirmPassword} disabled={busy}
                    placeholder="Repita a senha" autoComplete="new-password" />
                  <div className="tp-checks" aria-live="polite">
                    <span className={`tp-check ${checks.length ? 'ok' : ''}`}><span className="d" />10+ caracteres</span>
                    <span className={`tp-check ${checks.mixed ? 'ok' : ''}`}><span className="d" />Letras e números</span>
                    <span className={`tp-check ${checks.match ? 'ok' : ''}`}><span className="d" />Senhas iguais</span>
                  </div>
                </>
              )}

              {displayError && (
                <div role="alert" className="tp-error" key={displayError}>
                  <Icon node={TriangleAlert} /><span>{displayError}</span>
                </div>
              )}

              <button type="submit" className="tp-btn primary lg block" disabled={busy}>
                {busy ? (
                  <><span className="tp-spin" /><span>{signin ? 'Entrando…' : 'Criando conta…'}</span></>
                ) : (
                  <><span>{signin ? 'Entrar' : 'Criar conta'}</span><Icon node={ArrowRight} className="arr" /></>
                )}
              </button>
            </form>
          </div>
        </section>
        </div>
      </main>
    </div>
  );
};
