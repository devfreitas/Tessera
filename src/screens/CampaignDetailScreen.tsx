import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  Camera,
  Check,
  Copy,
  Crown,
  FileText,
  LockKeyhole,
  Pencil,
  Play,
  Settings,
  Trash2,
  UserRound,
  Users,
} from 'lucide';
import { Icon } from '../components/common/Icon';
import { AppNav } from '../components/common/AppNav';
import { CampaignAvatar } from '../components/campaign/CampaignAvatar';
import { themeOf, themeStyle } from '../components/campaign/themeStyle';
import { TableMap } from '../components/campaign/TableMap';
import { ManageCampaignModal, type ManageCampaignActions } from '../components/campaign/ManageCampaignModal';
import { squareAvatar } from '../utils/image';
import { fmtDuration } from '../shared/duration';
import type { CampaignItem, CampaignMemberItem, HomeUser } from '../app/types';

interface CampaignDetailScreenProps {
  campaign: CampaignItem;
  user: HomeUser;
  onBack: () => void;
  onAbout: () => void;
  onLogout: () => void;
  onEnterBoard: () => void;
  onOpenDocuments: () => void;
  onFetchMembers: (id: string) => Promise<CampaignMemberItem[]>;
  onFetchStatus: (id: string) => Promise<{ live: boolean; online: string[] }>;
  onSaveRecap: (id: string, recap: string) => Promise<void>;
  onSaveAvatar: (id: string, avatar: string | null) => Promise<void>;
  /** ações da janela de configurações (a mesma da lista de campanhas) */
  manage: ManageCampaignActions;
}

const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

export const CampaignDetailScreen: React.FC<CampaignDetailScreenProps> = ({
  campaign,
  user,
  onBack,
  onAbout,
  onLogout,
  onEnterBoard,
  onOpenDocuments,
  onFetchMembers,
  onFetchStatus,
  onSaveRecap,
  onSaveAvatar,
  manage,
}) => {
  const [members, setMembers] = useState<CampaignMemberItem[] | null>(null);
  const [status, setStatus] = useState<{ live: boolean; online: string[] } | null | 'error'>(null);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState<'' | 'recap' | 'avatar'>('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [codeInModal, setCodeInModal] = useState<string | null>(null);

  // com a janela aberta, a página de trás não rola e a tecla Esc fecha
  useEffect(() => {
    if (!settingsOpen) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.documentElement.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [settingsOpen]);

  // ao fechar as configurações, a lista "Na mesa" é lida de novo (alguém pode ter sido removido)
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !settingsOpen) {
      onFetchMembers(campaign.id)
        .then(setMembers)
        .catch(() => undefined);
    }
    wasOpen.current = settingsOpen;
  }, [settingsOpen, campaign.id, onFetchMembers]);

  const theme = themeOf(campaign.theme);
  const isGM = campaign.role === 'GM';
  // toda campanha tem exatamente um Mestre, que não pode sair: o resto são jogadores
  const players = members
    ? members.filter((m) => m.role === 'PLAYER').length
    : Math.max(0, (campaign.memberCount || 1) - 1);
  const boardLabel = isGM ? 'Iniciar Board' : 'Entrar no Board';

  useEffect(() => {
    let alive = true;
    setMembers(null);
    setStatus(null);
    setEditing(false);
    setError('');
    onFetchMembers(campaign.id)
      .then((m) => {
        if (alive) setMembers(m);
      })
      .catch(() => {
        if (alive) setMembers([]);
      });
    const readStatus = () =>
      onFetchStatus(campaign.id)
        .then((s) => {
          if (alive) setStatus(s);
        })
        .catch(() => {
          if (alive) setStatus('error');
        });
    void readStatus();
    const timer = window.setInterval(() => {
      if (!document.hidden) void readStatus();
    }, 20000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [campaign.id, onFetchMembers, onFetchStatus]);

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(campaign.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(`Copie o código manualmente: ${campaign.code}`);
    }
  };

  const changeAvatar = async (file?: File) => {
    if (!file) return;
    setBusy('avatar');
    setError('');
    try {
      await onSaveAvatar(campaign.id, await squareAvatar(file, theme.swatch[1]));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar a foto.');
    } finally {
      setBusy('');
    }
  };
  const removeAvatar = async () => {
    setBusy('avatar');
    setError('');
    try {
      await onSaveAvatar(campaign.id, null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível remover a foto.');
    } finally {
      setBusy('');
    }
  };

  const saveRecap = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('recap');
    setError('');
    try {
      await onSaveRecap(campaign.id, draft);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o resumo.');
    } finally {
      setBusy('');
    }
  };

  const live = status && status !== 'error' ? status.live : null;
  const online = status && status !== 'error' ? status.online : [];
  const liveText =
    live === true
      ? 'Sessão em andamento'
      : live === false
        ? isGM
          ? 'Mesa em repouso'
          : 'Aguardando o Mestre'
        : status === 'error'
          ? 'Situação indisponível'
          : 'Verificando a mesa';

  return (
    <div className="tc-app tc-themed" style={themeStyle(campaign.theme)}>
      <AppNav user={user} active="campaigns" onCampaigns={onBack} onAbout={onAbout} onLogout={onLogout} />
      <div className="tc-banner" style={{ backgroundImage: `url(/temas/${theme.id}.jpg)` }} aria-hidden="true" />

      <main className="tc-wrap tc-detail">
        <div className="tc-head">
          <div className="tc-photo">
            <CampaignAvatar name={campaign.name} src={campaign.avatar} className="tc-photo-img" />
            {isGM && (
              <div className="tc-photo-actions">
                <button type="button" onClick={() => fileRef.current?.click()} disabled={busy === 'avatar'}>
                  <Icon node={Camera} size="15" />{' '}
                  {busy === 'avatar' ? 'Salvando…' : campaign.avatar ? 'Trocar foto' : 'Enviar foto'}
                </button>
                {campaign.avatar && (
                  <button
                    type="button"
                    onClick={() => void removeAvatar()}
                    disabled={busy === 'avatar'}
                    aria-label="Remover foto"
                    title="Remover foto"
                  >
                    <Icon node={Trash2} size="15" />
                  </button>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    void changeAvatar(f);
                  }}
                />
              </div>
            )}
          </div>
          <div className="tc-head-text">
            <h1 title={campaign.name}>{campaign.name}</h1>
            <p className="tc-role">
              <Icon node={isGM ? Crown : UserRound} size="14" /> {isGM ? 'Mestre' : 'Jogador'}
            </p>
            <ul className="tc-facts">
              <li>
                <Icon node={Users} size="16" />{' '}
                {players === 0 ? 'Sem jogadores ainda' : `${players} ${players === 1 ? 'jogador' : 'jogadores'}`}
              </li>
              <li>
                <Icon node={LockKeyhole} size="15" /> Privada
              </li>
              {campaign.createdAt && (
                <li>
                  <Icon node={CalendarDays} size="15" /> Criada em {day(campaign.createdAt)}
                </li>
              )}
            </ul>
          </div>
          <button type="button" className="tc-btn line tc-head-config" onClick={() => setSettingsOpen(true)}>
            <Icon node={Settings} size="16" /> Configurações
          </button>
        </div>

        {error && (
          <p className="tc-error" role="alert">
            {error}
          </p>
        )}

        {editing ? (
          <form className="tc-recap-form" onSubmit={saveRecap}>
            <label htmlFor="tc-recap">Onde a história está</label>
            <textarea
              id="tc-recap"
              className="tc-input"
              rows={4}
              maxLength={1000}
              autoFocus
              value={draft}
              disabled={busy === 'recap'}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="O que aconteceu, onde o grupo parou, o que está em jogo."
            />
            <div>
              <button type="submit" className="tc-btn fill sm" disabled={busy === 'recap'}>
                {busy === 'recap' ? 'Salvando…' : 'Salvar resumo'}
              </button>
              <button type="button" className="tc-btn line sm" onClick={() => setEditing(false)}>
                Cancelar
              </button>
              <small>{draft.length}/1000</small>
            </div>
          </form>
        ) : (
          <div className="tc-summary">
            <p className={campaign.recap?.trim() ? '' : 'is-empty'}>
              {campaign.recap?.trim() ||
                (isGM
                  ? 'Esta campanha ainda não tem resumo. Escreva onde a história está para o grupo chegar à mesa sabendo.'
                  : 'O Mestre ainda não escreveu o resumo desta campanha.')}
            </p>
            {isGM && (
              <button
                type="button"
                className="tc-link"
                onClick={() => {
                  setDraft(campaign.recap ?? '');
                  setEditing(true);
                }}
              >
                <Icon node={Pencil} size="14" /> {campaign.recap?.trim() ? 'Editar resumo' : 'Escrever resumo'}
              </button>
            )}
          </div>
        )}

        <section className="tc-board-panel" aria-label="Mesa">
          <div className="tc-table">
            <TableMap theme={theme.id} />
            <div className="tc-table-info">
              <p className={`tc-live${live ? ' on' : ''}`} role="status">
                <i />
                {liveText}
              </p>
              <p className="tc-last">
                {campaign.lastSessionAt ? (
                  <>
                    Última sessão em{' '}
                    {new Date(campaign.lastSessionAt).toLocaleDateString('pt-BR', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                    {campaign.lastSessionSecs ? `, com ${fmtDuration(campaign.lastSessionSecs)} de duração` : ''}
                  </>
                ) : (
                  'Nenhuma sessão jogada ainda.'
                )}
              </p>
              <div className="tc-table-actions">
                <button type="button" className="tc-btn fill" onClick={onEnterBoard}>
                  <Icon node={Play} size="16" /> {boardLabel}
                </button>
                <button type="button" className="tc-btn line" onClick={onOpenDocuments}>
                  <Icon node={FileText} size="16" /> Documentos
                </button>
              </div>
            </div>
          </div>
          <aside className="tc-side">
            <h2>Na mesa</h2>
            {members === null ? (
              <p className="tc-muted">Carregando participantes…</p>
            ) : members.length === 0 ? (
              <p className="tc-muted">Não foi possível carregar os participantes.</p>
            ) : (
              <ul className="tc-people">
                {members.map((m) => (
                  <li key={m.id}>
                    <span className="av">
                      {m.avatar ? <img src={m.avatar} alt="" /> : m.name.slice(0, 1).toUpperCase()}
                      {online.includes(m.id) && <i title="Conectado agora" />}
                    </span>
                    <span className="nm">
                      {m.name}
                      {m.id === user.id ? ' (você)' : ''}
                    </span>
                    <small>{m.role === 'GM' ? 'Mestre' : 'Jogador'}</small>
                  </li>
                ))}
              </ul>
            )}
            <div className="tc-invite">
              <span>
                <small>Código de convite</small>
                <code>{campaign.code}</code>
              </span>
              <button type="button" className="tc-btn line sm" onClick={() => void copyInvite()}>
                <Icon node={copied ? Check : Copy} size="14" /> {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
          </aside>
        </section>
      </main>

      {settingsOpen && (
        // as janelas usam as classes `tp-` das folhas de estilo do portal
        <div className="tessera-portal tp-dashboard tc-modal-scope">
          <ManageCampaignModal
            key={campaign.id}
            campaign={campaign}
            userId={user.id}
            copiedCode={codeInModal}
            onCopy={(_, code) => {
              navigator.clipboard?.writeText(code).catch(() => undefined);
              setCodeInModal(code);
              window.setTimeout(() => setCodeInModal(null), 2000);
            }}
            onClose={() => setSettingsOpen(false)}
            {...manage}
            onDeleteCampaign={async (id) => {
              await manage.onDeleteCampaign(id);
              onBack();
            }}
            onLeaveCampaign={async (id) => {
              await manage.onLeaveCampaign(id);
              onBack();
            }}
          />
        </div>
      )}
    </div>
  );
};
