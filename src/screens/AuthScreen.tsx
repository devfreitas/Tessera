import React, { FormEvent, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CircleAlert, Eye, EyeOff } from 'lucide';
import { Icon } from '../components/common/Icon';
import { FogBackground } from '../components/common/FogBackground';
import { TesseraLogo } from '../components/common/TesseraLogo';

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

const PasswordField: React.FC<PasswordFieldProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled,
  minLength,
}) => {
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
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={128}
          required
          disabled={disabled}
        />
        <button
          type="button"
          className="tp-eye"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
        >
          <Icon node={visible ? EyeOff : Eye} size="18" />
        </button>
      </div>
    </div>
  );
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AuthScreen: React.FC<AuthScreenProps> = ({
  initialMode = 'signin',
  inviteCode,
  onBackToLanding,
  onSubmit,
  busy,
  externalError,
  onClearError,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [nameError, setNameError] = useState('');

  React.useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const checks = useMemo(
    () => ({
      length: password.length >= 10 && password.length <= 128,
      mixed: /[A-Za-zÀ-ÿ]/.test(password) && /[\d\W_]/.test(password),
      match: confirmPassword.length > 0 && password === confirmPassword,
    }),
    [password, confirmPassword],
  );

  const displayError = localError || externalError;

  const switchMode = (next: 'signin' | 'signup') => {
    if (next === mode) return;
    setMode(next);
    setLocalError('');
    setEmailError('');
    setNameError('');
    onClearError();
    setConfirmPassword('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setEmailError('');
    setNameError('');
    onClearError();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (mode === 'signup' && (trimmedName.length < 2 || trimmedName.length > 60)) {
      const msg = 'Informe um nome entre 2 e 60 caracteres.';
      setNameError(msg);
      setLocalError(msg);
      return;
    }
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      const msg = 'Informe um endereço de email válido.';
      setEmailError(msg);
      setLocalError(msg);
      return;
    }
    if (!password) {
      setLocalError('Informe a sua senha para continuar.');
      return;
    }
    if (mode === 'signup') {
      if (!checks.length) {
        setLocalError('A senha precisa ter entre 10 e 128 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('As senhas digitadas não coincidem.');
        return;
      }
    }
    await onSubmit({ mode, name: mode === 'signup' ? trimmedName : undefined, email: trimmedEmail, password });
  };

  const signin = mode === 'signin';

  return (
    <div className="tessera-portal tp-root tp-site">
      <FogBackground />

      <header className="tp-nav tessera-nav">
        <a
          href="/"
          onClick={(e) => {
            if (onBackToLanding) {
              e.preventDefault();
              onBackToLanding();
            }
          }}
          aria-label="Tessera, início"
        >
          <TesseraLogo size="sm" />
        </a>
        {onBackToLanding && (
          <button type="button" className="tp-backbtn" onClick={onBackToLanding} disabled={busy}>
            <Icon node={ArrowLeft} size="17" />
            Voltar ao início
          </button>
        )}
      </header>

      <main>
        <div className="tp-auth-wrap">
          <section className="tp-card tp-rise" aria-labelledby="tp-auth-title">
            <div className="tp-seg" data-mode={mode} role="group" aria-label="Entrar ou criar conta">
              <button type="button" aria-pressed={signin} onClick={() => switchMode('signin')} disabled={busy}>
                Entrar
              </button>
              <button type="button" aria-pressed={!signin} onClick={() => switchMode('signup')} disabled={busy}>
                Criar conta
              </button>
            </div>

            <div key={mode} className="tp-form-wrap">
              <h1 id="tp-auth-title">{signin ? 'Entre na sua conta' : 'Crie sua conta'}</h1>
              <p className="lead">
                {signin
                  ? 'Continue suas campanhas no ponto em que parou.'
                  : 'Leva menos de um minuto. Sem complicação.'}
              </p>
              {inviteCode && (
                <div className="tp-invite">
                  <span className="tp-eyebrow">Convite · {inviteCode}</span>
                </div>
              )}

              <form className="tp-form" onSubmit={handleSubmit} noValidate>
                {!signin && (
                  <div className="tp-field">
                    <label htmlFor="ts-name">Nome</label>
                    <input
                      id="ts-name"
                      className="tp-input"
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (nameError) {
                          setNameError('');
                          setLocalError('');
                        }
                      }}
                      placeholder="Como você será chamado na mesa"
                      autoComplete="name"
                      minLength={2}
                      maxLength={60}
                      aria-invalid={Boolean(nameError)}
                      aria-describedby={nameError ? 'ts-name-error' : undefined}
                      required
                      disabled={busy}
                    />
                    {nameError && (
                      <p id="ts-name-error" className="mt-1 text-xs text-[#F2B8B0]">
                        {nameError}
                      </p>
                    )}
                  </div>
                )}

                <div className="tp-field">
                  <label htmlFor="ts-email">Email</label>
                  <input
                    id="ts-email"
                    className="tp-input"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) {
                        setEmailError('');
                        setLocalError('');
                      }
                    }}
                    placeholder="voce@exemplo.com"
                    autoComplete="email"
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={emailError ? 'ts-email-error' : undefined}
                    required
                    disabled={busy}
                  />
                  {emailError && (
                    <p id="ts-email-error" className="mt-1 text-xs text-[#F2B8B0]">
                      {emailError}
                    </p>
                  )}
                </div>

                <PasswordField
                  id="ts-password"
                  label="Senha"
                  value={password}
                  onChange={setPassword}
                  disabled={busy}
                  placeholder={signin ? 'Sua senha' : 'Mínimo de 10 caracteres'}
                  autoComplete={signin ? 'current-password' : 'new-password'}
                  minLength={10}
                />

                {!signin && (
                  <>
                    <PasswordField
                      id="ts-confirm-password"
                      label="Confirmar senha"
                      value={confirmPassword}
                      onChange={setConfirmPassword}
                      disabled={busy}
                      placeholder="Repita a senha"
                      autoComplete="new-password"
                    />
                    <div className="tp-checks" aria-live="polite">
                      <span className={`tp-check ${checks.length ? 'ok' : ''}`}>
                        <span className="d" />
                        10+ caracteres
                      </span>
                      <span className={`tp-check ${checks.mixed ? 'ok' : ''}`}>
                        <span className="d" />
                        Letras e números
                      </span>
                      <span className={`tp-check ${checks.match ? 'ok' : ''}`}>
                        <span className="d" />
                        Senhas iguais
                      </span>
                    </div>
                  </>
                )}

                {displayError && (
                  <div role="alert" className="tp-error" key={displayError}>
                    <Icon node={CircleAlert} size="18" />
                    <span>{displayError}</span>
                  </div>
                )}

                <button type="submit" className="tp-btn primary lg block" disabled={busy}>
                  {busy ? (
                    <>
                      <span className="tp-spin" />
                      <span>{signin ? 'Entrando…' : 'Criando conta…'}</span>
                    </>
                  ) : (
                    <>
                      <span>{signin ? 'Entrar' : 'Criar conta'}</span>
                      <Icon node={ArrowRight} size="18" className="arr" />
                    </>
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
