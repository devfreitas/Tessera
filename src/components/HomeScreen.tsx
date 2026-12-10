import React, { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { TesseraLogo } from './TesseraLogo';
import { FogBackground } from './FogBackground';
import './portal.css';

export interface HomeUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
}

export interface CampaignItem {
  id: string;
  name: string;
  code: string;
  role: 'GM' | 'PLAYER';
  visibility: string;
  memberCount: number;
}

export interface CampaignMemberItem {
  id: string;
  name: string;
  role: 'GM' | 'PLAYER';
}

interface HomeScreenProps {
  user: HomeUser;
  onOpenLanding?: () => void;
  campaigns: CampaignItem[];
  isLoadingCampaigns: boolean;
  loadError: string;
  onRetryLoad: () => Promise<void>;
  onCreateCampaign: (name: string) => Promise<void>;
  onJoinCampaign: (code: string) => Promise<void>;
  onEnterCampaign: (campaign: CampaignItem) => void;
  onRenameCampaign: (campaignId: string, name: string) => Promise<void>;
  onRegenerateCode: (campaignId: string) => Promise<string>;
  onFetchMembers: (campaignId: string) => Promise<CampaignMemberItem[]>;
  onRemoveMember: (campaignId: string, memberUserId: string) => Promise<void>;
  onDeleteCampaign: (campaignId: string) => Promise<void>;
  onLeaveCampaign: (campaignId: string) => Promise<void>;
  onLogout: () => Promise<void>;
  actionBusy: boolean;
  feedbackError: string;
  feedbackNotice: string;
  onClearFeedback: () => void;
}


export const HomeScreen: React.FC<HomeScreenProps> = ({
  user,
  onOpenLanding,
  campaigns,
  isLoadingCampaigns,
  loadError,
  onRetryLoad,
  onCreateCampaign,
  onJoinCampaign,
  onEnterCampaign,
  onRenameCampaign,
  onRegenerateCode,
  onFetchMembers,
  onRemoveMember,
  onDeleteCampaign,
  onLeaveCampaign,
  onLogout,
  actionBusy,
  feedbackError,
  feedbackNotice,
  onClearFeedback,
}) => {
  const [activeActionModal, setActiveActionModal] = useState<'none' | 'create' | 'join'>('none');
  const [campaignName, setCampaignName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const [roleFilter, setRoleFilter] = useState<'ALL' | 'GM' | 'PLAYER'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [managingCampaignId, setManagingCampaignId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [members, setMembers] = useState<CampaignMemberItem[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [manageBusy, setManageBusy] = useState(false);
  const [manageError, setManageError] = useState('');
  const [manageNotice, setManageNotice] = useState('');
  const [confirmDanger, setConfirmDanger] = useState(false);

  const profileMenuRef = useRef<HTMLDivElement>(null);

  const managingCampaign =
    campaigns.find((c) => c.id === managingCampaignId) || null;

  const stats = useMemo(() => {
    const gmCount = campaigns.filter((c) => c.role === 'GM').length;
    const playerCount = campaigns.filter((c) => c.role === 'PLAYER').length;
    return { total: campaigns.length, gmCount, playerCount };
  }, [campaigns]);

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (roleFilter !== 'ALL' && c.role !== roleFilter) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.code.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [campaigns, roleFilter, searchQuery]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
        setActiveActionModal('none');
        setManagingCampaignId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const openManageModal = async (e: React.MouseEvent, campaign: CampaignItem) => {
    e.stopPropagation();
    onClearFeedback();
    setManagingCampaignId(campaign.id);
    setEditName(campaign.name);
    setManageError('');
    setManageNotice('');
    setConfirmDanger(false);
    setMembers([]);
    setLoadingMembers(true);
    try {
      const list = await onFetchMembers(campaign.id);
      setMembers(list);
    } catch (err) {
      setManageError(
        err instanceof Error ? err.message : 'Não foi possível carregar os membros.'
      );
    } finally {
      setLoadingMembers(false);
    }
  };

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!managingCampaign || editName.trim().length < 2) return;
    setManageBusy(true);
    setManageError('');
    setManageNotice('');
    try {
      await onRenameCampaign(managingCampaign.id, editName.trim());
      setManageNotice('Título do tomo atualizado.');
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao renomear.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleRegenerateInvite = async () => {
    if (!managingCampaign) return;
    setManageBusy(true);
    setManageError('');
    setManageNotice('');
    try {
      const newCode = await onRegenerateCode(managingCampaign.id);
      setManageNotice(`Novo selo de convite: ${newCode}`);
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao gerar código.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleKickMember = async (member: CampaignMemberItem) => {
    if (!managingCampaign) return;
    setManageBusy(true);
    setManageError('');
    setManageNotice('');
    try {
      await onRemoveMember(managingCampaign.id, member.id);
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      setManageNotice(`${member.name} foi desligado(a) desta crônica.`);
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao remover membro.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleDangerAction = async () => {
    if (!managingCampaign) return;
    setManageBusy(true);
    setManageError('');
    try {
      if (managingCampaign.role === 'GM') {
        await onDeleteCampaign(managingCampaign.id);
      } else {
        await onLeaveCampaign(managingCampaign.id);
      }
      setManagingCampaignId(null);
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao concluir operação.');
      setManageBusy(false);
    }
  };

  const firstName = user.name.trim().split(/\s+/)[0] || user.name;
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!campaignName.trim()) return;
    await onCreateCampaign(campaignName.trim());
    setCampaignName('');
    setActiveActionModal('none');
  };

  const handleJoinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    await onJoinCampaign(joinCode.trim().toUpperCase());
    setJoinCode('');
    setActiveActionModal('none');
  };

  const copyInviteCode = (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 2000);
  };

  const FILTERS: Array<{ key: 'ALL' | 'GM' | 'PLAYER'; label: string; count: number }> = [
    { key: 'ALL', label: 'Todas', count: stats.total },
    { key: 'GM', label: 'Como Mestre', count: stats.gmCount },
    { key: 'PLAYER', label: 'Como jogador', count: stats.playerCount },
  ];

  const openCreate = () => { onClearFeedback(); setActiveActionModal('create'); };
  const openJoin = () => { onClearFeedback(); setActiveActionModal('join'); };

  return (
    <div className="tessera-portal tp-root">
      <FogBackground />

      <header className="tp-nav">
        <div className="actions">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              setActiveActionModal('none');
              setRoleFilter('ALL');
              setSearchQuery('');
              onClearFeedback();
            }}
            aria-label="Tessera — início"
          >
            <TesseraLogo size="sm" />
          </a>
          {onOpenLanding && (
            <button type="button" onClick={onOpenLanding} className="tp-btn ghost sm hide-sm">Sobre</button>
          )}
        </div>

        <div className="tp-profile" ref={profileMenuRef}>
          <button
            type="button"
            onClick={() => setProfileMenuOpen((prev) => !prev)}
            aria-expanded={profileMenuOpen}
            aria-haspopup="menu"
            className="tp-profile-btn"
          >
            <span className="tp-avatar">{initials}</span>
            <span className="tp-profile-name">{firstName}</span>
            <svg className={`chev ${profileMenuOpen ? 'open' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {profileMenuOpen && (
            <div role="menu" className="tp-menu">
              <div className="who">
                <p className="n">{user.name}</p>
                <p className="e">{user.email}</p>
              </div>
              <div className="row"><span>Campanhas</span><b>{campaigns.length}</b></div>
              <button
                type="button"
                role="menuitem"
                className="out"
                onClick={() => { setProfileMenuOpen(false); onLogout(); }}
              >
                Sair da conta
              </button>
            </div>
          )}
        </div>
      </header>

      <main>
        <div className="tp-home">
          <section className="tp-home-hero">
            <span className="tp-eyebrow tp-rise" style={{ '--i': 0 } as React.CSSProperties}><i /> Olá, {firstName}</span>
            <h1 className="tp-title tp-rise" style={{ '--i': 1 } as React.CSSProperties}>
              Suas <em>campanhas</em>
            </h1>
            {(campaigns.length > 0 || isLoadingCampaigns) && (
            <div className="tp-cta tp-rise" style={{ '--i': 2 } as React.CSSProperties}>
              <button type="button" className="tp-btn primary" onClick={openCreate}>Nova campanha <span className="arr">+</span></button>
              <button type="button" className="tp-btn ghost" onClick={openJoin}>Entrar com código</button>
            </div>
            )}
          </section>

          {(feedbackError || feedbackNotice) && (
            <div role={feedbackError ? 'alert' : 'status'} className={`tp-banner ${feedbackError ? 'err' : 'ok'}`}>
              <span>{feedbackError || feedbackNotice}</span>
              <button type="button" onClick={onClearFeedback} aria-label="Fechar aviso">×</button>
            </div>
          )}

          {campaigns.length > 0 && (
            <div className="tp-toolbar">
              <div className="tp-tabs" role="tablist" aria-label="Filtrar campanhas">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    role="tab"
                    aria-selected={roleFilter === f.key}
                    className={roleFilter === f.key ? 'on' : ''}
                    onClick={() => setRoleFilter(f.key)}
                  >
                    {f.label} <small>{f.count}</small>
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar campanha…"
                aria-label="Buscar campanha"
                className="tp-input tp-search"
              />
            </div>
          )}

          {isLoadingCampaigns ? (
            <div className="tp-grid-cards" aria-busy="true">
              {[0, 1, 2].map((i) => <div key={i} className="tp-camp tp-skel" />)}
            </div>
          ) : loadError ? (
            <div className="tp-empty">
              <h2>Não foi possível carregar</h2>
              <p>{loadError}</p>
              <button type="button" className="tp-btn ghost" onClick={onRetryLoad}>Tentar novamente</button>
            </div>
          ) : campaigns.length === 0 ? (
            <div className="tp-empty">
              <div className="tp-empty-die" aria-hidden="true">
                <svg viewBox="0 0 100 100" width="64" height="64" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
                  <polygon points="50,4 92,28 92,72 50,96 8,72 8,28" />
                  <polygon points="50,18 78,62 22,62" strokeWidth="1.4" />
                </svg>
              </div>
              <h2>Nenhuma campanha ainda</h2>
              <p>Crie uma como Mestre para preparar seus mapas, ou entre na mesa de outro Mestre com um código de convite.</p>
              <div className="tp-cta">
                <button type="button" className="tp-btn primary" onClick={openCreate}>Criar primeira campanha <span className="arr">+</span></button>
                <button type="button" className="tp-btn ghost" onClick={openJoin}>Entrar com código</button>
              </div>
            </div>
          ) : filteredCampaigns.length === 0 ? (
            <div className="tp-empty">
              <h2>Nada encontrado</h2>
              <p>Nenhuma campanha corresponde ao filtro atual.</p>
              <button type="button" className="tp-btn ghost" onClick={() => { setRoleFilter('ALL'); setSearchQuery(''); }}>Limpar filtros</button>
            </div>
          ) : (
            <div id="campaigns-heading" className="tp-grid-cards">
              {filteredCampaigns.map((campaign, index) => {
                const isGM = campaign.role === 'GM';
                const participants = campaign.memberCount || 1;
                return (
                  <article
                    key={campaign.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onEnterCampaign(campaign)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onEnterCampaign(campaign);
                      }
                    }}
                    style={{ animationDelay: `${Math.min(index * 60, 300)}ms` }}
                    className="tp-camp"
                  >
                    <div className="top">
                      <span className={`tp-badge ${isGM ? 'gm' : ''}`}>{isGM ? 'Mestre' : 'Jogador'}</span>
                      <button
                        type="button"
                        onClick={(e) => openManageModal(e, campaign)}
                        title="Configurações e participantes"
                        className="tp-gear"
                        aria-label={`Gerenciar ${campaign.name}`}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                          <circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" />
                        </svg>
                      </button>
                    </div>
                    <h2>{campaign.name}</h2>
                    <p className="meta">{participants} {participants === 1 ? 'participante' : 'participantes'}</p>
                    <div className="foot">
                      <button
                        type="button"
                        onClick={(e) => copyInviteCode(e, campaign.code)}
                        title="Copiar código de convite"
                        className="tp-code"
                      >
                        <code>{campaign.code}</code>
                        <span>{copiedCode === campaign.code ? '✓ copiado' : 'copiar'}</span>
                      </button>
                      <span className="open">Abrir <span className="arr">→</span></span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {activeActionModal !== 'none' && (
        <div className="tp-modal-back" onClick={() => !actionBusy && setActiveActionModal('none')}>
          <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="tp-modal">
            {activeActionModal === 'create' ? (
              <form onSubmit={handleCreateSubmit}>
                <div className="hd">
                  <h2>Nova campanha</h2>
                  <button type="button" onClick={() => setActiveActionModal('none')} disabled={actionBusy} aria-label="Fechar">×</button>
                </div>
                <p className="lead">Um tabuleiro privado será criado, com um código para convidar seus jogadores.</p>
                <label className="tp-field">
                  <span>Nome da campanha</span>
                  <input
                    type="text"
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    placeholder="Ex.: As Cinzas de Valdris"
                    minLength={2}
                    maxLength={80}
                    required
                    autoFocus
                    disabled={actionBusy}
                    className="tp-input"
                  />
                </label>
                <div className="tp-modal-actions">
                  <button type="button" className="tp-btn ghost" onClick={() => setActiveActionModal('none')} disabled={actionBusy}>Cancelar</button>
                  <button type="submit" className="tp-btn primary" disabled={actionBusy || campaignName.trim().length < 2}>
                    {actionBusy ? 'Criando…' : 'Criar campanha'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleJoinSubmit}>
                <div className="hd">
                  <h2>Entrar com código</h2>
                  <button type="button" onClick={() => setActiveActionModal('none')} disabled={actionBusy} aria-label="Fechar">×</button>
                </div>
                <p className="lead">Digite o código de convite enviado pelo Mestre da mesa.</p>
                <label className="tp-field">
                  <span>Código da sala</span>
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="EX.: A7K9P2QX"
                    minLength={6}
                    maxLength={12}
                    required
                    autoFocus
                    disabled={actionBusy}
                    className="tp-input tp-code-input"
                  />
                </label>
                <div className="tp-modal-actions">
                  <button type="button" className="tp-btn ghost" onClick={() => setActiveActionModal('none')} disabled={actionBusy}>Cancelar</button>
                  <button type="submit" className="tp-btn primary" disabled={actionBusy || joinCode.trim().length < 6}>
                    {actionBusy ? 'Verificando…' : 'Entrar'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {managingCampaign && (
        <div className="tp-modal-back" onClick={() => setManagingCampaignId(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="manage-campaign-title"
            onClick={(e) => e.stopPropagation()}
            className="tp-modal wide"
          >
            <div className="hd">
              <div>
                <span className={`tp-badge ${managingCampaign.role === 'GM' ? 'gm' : ''}`}>
                  {managingCampaign.role === 'GM' ? 'Mestre' : 'Jogador'}
                </span>
                <h2 id="manage-campaign-title">{managingCampaign.name}</h2>
              </div>
              <button type="button" onClick={() => setManagingCampaignId(null)} aria-label="Fechar">×</button>
            </div>

            <div className="tp-modal-body">
              {(manageError || manageNotice) && (
                <div className={`tp-banner ${manageError ? 'err' : 'ok'}`}><span>{manageError || manageNotice}</span></div>
              )}

              {managingCampaign.role === 'GM' && (
                <form onSubmit={handleRenameSubmit} className="tp-field">
                  <span>Nome da campanha</span>
                  <div className="tp-inline">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      minLength={2}
                      maxLength={80}
                      required
                      disabled={manageBusy}
                      className="tp-input"
                    />
                    <button
                      type="submit"
                      className="tp-btn primary sm"
                      disabled={manageBusy || editName.trim().length < 2 || editName.trim() === managingCampaign.name}
                    >
                      Salvar
                    </button>
                  </div>
                </form>
              )}

              <div className="tp-invite-box">
                <div>
                  <p className="k">Código de convite</p>
                  <p className="v">{managingCampaign.code}</p>
                </div>
                <div className="tp-inline">
                  <button type="button" className="tp-btn ghost sm" onClick={(e) => copyInviteCode(e, managingCampaign.code)}>
                    {copiedCode === managingCampaign.code ? 'Copiado ✓' : 'Copiar'}
                  </button>
                  {managingCampaign.role === 'GM' && (
                    <button
                      type="button"
                      className="tp-btn ghost sm"
                      onClick={handleRegenerateInvite}
                      disabled={manageBusy}
                      title="Invalida o código antigo e gera um novo"
                    >
                      Gerar novo
                    </button>
                  )}
                </div>
              </div>

              <div>
                <h3 className="tp-h3">Participantes ({loadingMembers ? '…' : members.length})</h3>
                {loadingMembers ? (
                  <div className="tp-members"><div className="tp-skel row" /><div className="tp-skel row" /></div>
                ) : (
                  <ul className="tp-members">
                    {members.map((member) => (
                      <li key={member.id}>
                        <span className="tp-avatar sm">{member.name.slice(0, 2).toUpperCase()}</span>
                        <span className="nm">{member.name}{member.id === user.id ? ' (você)' : ''}</span>
                        <span className={`tp-badge ${member.role === 'GM' ? 'gm' : ''}`}>{member.role === 'GM' ? 'Mestre' : 'Jogador'}</span>
                        {managingCampaign.role === 'GM' && member.id !== user.id && (
                          <button type="button" className="tp-danger-link" onClick={() => handleKickMember(member)} disabled={manageBusy}>Remover</button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="tp-danger-zone">
                {!confirmDanger ? (
                  <button type="button" className="tp-danger-link" onClick={() => setConfirmDanger(true)}>
                    {managingCampaign.role === 'GM' ? 'Excluir campanha…' : 'Sair desta campanha…'}
                  </button>
                ) : (
                  <div className="box">
                    <p>
                      {managingCampaign.role === 'GM'
                        ? 'Isso apaga a campanha e remove todos os participantes. Não dá para desfazer.'
                        : 'Você perde o acesso a esta mesa até receber um novo código de convite.'}
                    </p>
                    <div className="tp-inline">
                      <button type="button" className="tp-btn danger sm" onClick={handleDangerAction} disabled={manageBusy}>
                        {manageBusy ? 'Processando…' : managingCampaign.role === 'GM' ? 'Confirmar exclusão' : 'Confirmar saída'}
                      </button>
                      <button type="button" className="tp-btn ghost sm" onClick={() => setConfirmDanger(false)} disabled={manageBusy}>Cancelar</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="tp-footer">
        <TesseraLogo size="sm" />
        <span>Código aberto · Licença MIT</span>
      </footer>
    </div>
  );
};
