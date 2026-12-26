import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide';
import { Icon } from './Icon';
import type { HomeUser } from '../../app/types';
import { NICKNAME_MAX, NICKNAME_MIN, displayName } from '../../shared/profile';
import { openPhoto } from '../../utils/image';
import type { Crop } from '../../utils/crop';
import { PhotoCropper } from './PhotoCropper';
import { initials } from '../../utils/initials';

export interface ProfileInput {
  nickname?: string | null;
  avatar?: string | null;
}

interface Props {
  user: HomeUser;
  onSave: (input: ProfileInput) => Promise<void>;
  onClose: () => void;
}

/** Apelido e foto do usuário. Nada é gravado antes de "Salvar perfil". */
export const ProfileDialog: React.FC<Props> = ({ user, onSave, onClose }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const fullName = user.fullName || user.name;
  const [nickname, setNickname] = useState(user.nickname ?? '');
  const [avatar, setAvatar] = useState<string | null>(user.avatar ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // a foto escolhida fica guardada enquanto a janela está aberta, para dar para ajustar o enquadramento de novo
  const [photo, setPhoto] = useState<{ image: HTMLImageElement; crop?: Crop } | null>(null);
  const [cropping, setCropping] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  const trimmed = nickname.trim();
  const tooShort = trimmed.length > 0 && trimmed.length < NICKNAME_MIN;
  const nickChanged = trimmed !== (user.nickname ?? '');
  const photoChanged = avatar !== (user.avatar ?? null);

  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    setError('');
    try {
      setPhoto({ image: await openPhoto(f) });
      setCropping(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível ler essa imagem.');
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tooShort) return;
    setBusy(true);
    setError('');
    try {
      await onSave({ ...(nickChanged ? { nickname: trimmed || null } : {}), ...(photoChanged ? { avatar } : {}) });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o perfil.');
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={ref}
      className="tc-dialog"
      aria-labelledby="perfil-titulo"
      onCancel={(e) => {
        e.preventDefault();
        if (cropping) setCropping(false);
        else onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !cropping) onClose();
      }}
    >
      <form onSubmit={submit}>
        {cropping && photo ? (
          <>
            <div className="tc-dialog-head">
              <h2 id="perfil-titulo">Ajustar foto</h2>
            </div>
            <PhotoCropper
              image={photo.image}
              initial={photo.crop}
              onCancel={() => setCropping(false)}
              onUse={(url, crop) => {
                setAvatar(url);
                setPhoto({ image: photo.image, crop });
                setCropping(false);
              }}
            />
          </>
        ) : (
          <>
            <div className="tc-dialog-head">
              <h2 id="perfil-titulo">Seu perfil</h2>
              <button type="button" onClick={onClose} aria-label="Fechar">
                <Icon node={X} size="18" />
              </button>
            </div>

            <div className="tc-me-row">
              <span className="tc-me-photo">
                {avatar ? (
                  <img src={avatar} alt="Sua foto de perfil" />
                ) : (
                  initials(displayName({ name: fullName, nickname }))
                )}
              </span>
              <div className="tc-me-actions">
                <button type="button" className="tc-btn line sm" onClick={() => file.current?.click()} disabled={busy}>
                  {avatar ? 'Trocar foto' : 'Enviar foto'}
                </button>
                {avatar && photo?.crop && (
                  <button type="button" className="tc-btn line sm" onClick={() => setCropping(true)} disabled={busy}>
                    Ajustar
                  </button>
                )}
                {avatar && (
                  <button
                    type="button"
                    className="tc-btn line sm"
                    onClick={() => {
                      setAvatar(null);
                      setPhoto(null);
                    }}
                    disabled={busy}
                  >
                    Remover
                  </button>
                )}
                <input
                  ref={file}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={(e) => {
                    void pick(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            <label className="tc-field">
              Apelido
              <input
                className="tc-input"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={NICKNAME_MAX}
                placeholder={fullName}
                autoComplete="nickname"
                disabled={busy}
              />
              <small>
                Aparece no lugar do seu nome nas campanhas e na mesa. Deixe em branco para usar “{fullName}”.
              </small>
            </label>

            <div className="tc-field">
              E-mail<output>{user.email}</output>
            </div>

            {(error || tooShort) && (
              <p className="tc-error" role="alert">
                {error || `O apelido precisa de pelo menos ${NICKNAME_MIN} caracteres.`}
              </p>
            )}

            <div className="tc-dialog-actions">
              <button type="button" className="tc-btn line" onClick={onClose}>
                Cancelar
              </button>
              <button
                type="submit"
                className="tc-btn fill"
                disabled={busy || tooShort || (!nickChanged && !photoChanged)}
              >
                Salvar perfil
              </button>
            </div>
          </>
        )}
      </form>
    </dialog>
  );
};
