import React, { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check } from 'lucide';
import { Icon } from './Icon';
import { TesseraLogo } from './TesseraLogo';
import { FogBackground } from './FogBackground';
import { ThemePicker } from './ThemePicker';
import { MAP_PRESETS } from '../shared/constants';
import { type CampaignSettings, TOOL_INFO, type ToolKey, normalizeSettings } from '../shared/settings';
import { THEMES, DEFAULT_THEME } from '../shared/themes';
import { CampaignScene } from './CampaignScene';
import { CardOrnament } from './CardOrnament';
import { fmtDuration } from '../shared/duration';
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
  theme?: string;
  recap?: string;
  recapAt?: string | null;
  lastSessionAt?: string | null;
  lastSessionSecs?: number | null;
  settings?: CampaignSettings;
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
  onCreateCampaign: (name: string, theme: string, map?: { cols: number; rows: number }) => Promise<void>;
  onChangeTheme: (campaignId: string, theme: string) => Promise<void>;
  onSaveSettings: (campaignId: string, settings: CampaignSettings) => Promise<void>;
  onJoinCampaign: (code: string) => Promise<void>;
  onImportCampaign: (file: File) => Promise<void>;
  onExportCampaign: (campaign: CampaignItem) => Promise<void>;
  onEnterCampaign: (campaign: CampaignItem) => void;
  onRenameCampaign: (campaignId: string, name: string) => Promise<void>;
  onRegenerateCode: (campaignId: string) => Promise<string>;
  onFetchMembers: (campaignId: string) => Promise<CampaignMemberItem[]>;
  onFetchStatus: (campaignId: string) => Promise<{ live: boolean; online: string[] }>;
  onSaveRecap: (campaignId: string, recap: string) => Promise<void>;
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
  onImportCampaign,
  onExportCampaign,
  onEnterCampaign,
  onRenameCampaign,
  onChangeTheme,
  onSaveSettings,
  onRegenerateCode,
  onFetchMembers,
  onFetchStatus,
  onSaveRecap,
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
  const [editTheme, setEditTheme] = useState<string>(DEFAULT_THEME);
  const [newTheme, setNewTheme] = useState<string>(DEFAULT_THEME);
  const [newMap, setNewMap] = useState<string>('21x12');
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
  const [editTools, setEditTools] = useState<Partial<Record<ToolKey, boolean>>>({});
  const [editMap, setEditMap] = useState<string>('21x12');
  const mapOf = (v: string) => { const [c, r] = v.split('x').map(Number); return c === 21 && r === 12 ? undefined : { cols: c, rows: r }; };
  const draftSettings = () => normalizeSettings({ tools: editTools, map: mapOf(editMap) });
  const [manageBusy, setManageBusy] = useState(false);
  const [manageError, setManageError] = useState('');
  const [manageNotice, setManageNotice] = useState('');
  const [confirmDanger, setConfirmDanger] = useState(false);

  const profileMenuRef = useRef<HTMLDivElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  // painel de entrada: abre ao clicar na campanha, o Mestre/jogador confirma com "Entrar agora"
  const [entryId, setEntryId] = useState<string | null>(null);
  // com um modal aberto, a página de trás não rola (nem pelo "scroll encadeado")
  const modalOpen = activeActionModal !== 'none' || entryId !== null || managingCampaignId !== null;
  useEffect(() => {
    if (!modalOpen) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = prev; };
  }, [modalOpen]);
  const [entryMembers, setEntryMembers] = useState<CampaignMemberItem[] | null>(null);
  const [entryError, setEntryError] = useState('');
  const [entryCopied, setEntryCopied] = useState(false);
  const [entryStatus, setEntryStatus] = useState<{ live: boolean; online: string[] } | null>(null);
  const [recapDraft, setRecapDraft] = useState('');   // resumo da última sessão, editado nas configurações
  const entryCampaign = campaigns.find((c) => c.id === entryId) || null;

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

  const openEntry = async (campaign: CampaignItem) => {
    onClearFeedback();
    setEntryId(campaign.id);
    setEntryMembers(null);
    setEntryError('');
    setEntryCopied(false);
    setEntryStatus(null);
    const [mem, st] = await Promise.allSettled([onFetchMembers(campaign.id), onFetchStatus(campaign.id)]);
    if (mem.status === 'fulfilled') setEntryMembers(mem.value);
    else { setEntryMembers([]); setEntryError('Não foi possível carregar os participantes.'); }
    if (st.status === 'fulfilled') setEntryStatus(st.value);
  };
  const closeEntry = () => setEntryId(null);
  const confirmEntry = () => { if (entryCampaign) { const c = entryCampaign; setEntryId(null); onEnterCampaign(c); } };

  const openManageModal = async (e: React.MouseEvent, campaign: CampaignItem) => {
    e.stopPropagation();
    onClearFeedback();
    setManagingCampaignId(campaign.id);
    setEditName(campaign.name);
    setEditTheme(campaign.theme || DEFAULT_THEME);
    setEditTools({ ...(campaign.settings?.tools ?? {}) });
    setEditMap(campaign.settings?.map ? `${campaign.settings.map.cols}x${campaign.settings.map.rows}` : '21x12');
    setRecapDraft(campaign.recap || '');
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
      setManageNotice('Nome da campanha atualizado.');
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao renomear.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleRecapSubmit = async () => {
    if (!managingCampaign) return;
    setManageBusy(true); setManageError(''); setManageNotice('');
    try {
      await onSaveRecap(managingCampaign.id, recapDraft);
      setManageNotice('Resumo da última sessão salvo.');
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Não foi possível salvar o resumo.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleToolsSubmit = async () => {
    if (!managingCampaign) return;
    setManageBusy(true); setManageError(''); setManageNotice('');
    try {
      await onSaveSettings(managingCampaign.id, draftSettings());
      setManageNotice('Ferramentas da mesa atualizadas. Quem estiver na mesa vê a mudança na hora.');
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao salvar as ferramentas.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleThemeSubmit = async () => {
    if (!managingCampaign) return;
    setManageBusy(true);
    setManageError('');
    setManageNotice('');
    try {
      await onChangeTheme(managingCampaign.id, editTheme);
      const label = THEMES.find((t) => t.id === editTheme)?.label ?? editTheme;
      setManageNotice(`Tema “${label}” aplicado. Quem estiver na mesa vê a mudança na hora.`);
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao trocar o tema.');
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
    const [mc, mr] = newMap.split('x').map(Number);
    await onCreateCampaign(campaignName.trim(), newTheme, mc === 21 ? undefined : { cols: mc, rows: mr });
    setNewMap('21x12');
    setCampaignName('');
    setNewTheme(DEFAULT_THEME);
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
    <div className="tessera-portal tp-root tp-dashboard">
      <FogBackground />

      <header className="tp-nav">
        <div className="actions">
          <a
            href="/"
            onClick={(e) => { e.preventDefault(); onOpenLanding?.(); }}
            aria-label="Tessera — início"
          >
            <TesseraLogo size="sm" />
          </a>
          {onOpenLanding && (
            <button type="button" onClick={onOpenLanding} className="tp-navlink hide-sm">Sobre</button>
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
          <input ref={importRef} type="file" accept=".json,application/json" hidden
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void onImportCampaign(f); }} />
          <section className="tp-home-hero">
            <span className="tp-eyebrow tp-rise" style={{ '--i': 0 } as React.CSSProperties}><i /> Olá, {firstName}</span>
            <h1 className="tp-title tp-rise" style={{ '--i': 1 } as React.CSSProperties}>
              Suas <em>campanhas</em>
            </h1>
            {(campaigns.length > 0 || isLoadingCampaigns) && (
            <div className="tp-cta tp-rise" style={{ '--i': 2 } as React.CSSProperties}>
              <button type="button" className="tp-btn primary" onClick={openCreate}>Nova campanha <span className="arr">+</span></button>
              <button type="button" className="tp-btn ghost" onClick={openJoin}>Entrar com código</button>
                <button type="button" className="tp-btn ghost" onClick={() => importRef.current?.click()} disabled={actionBusy}>Importar campanha</button>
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
                <button type="button" className="tp-btn ghost" onClick={() => importRef.current?.click()} disabled={actionBusy}>Importar campanha</button>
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
                const cardTheme = THEMES.find((x) => x.id === (campaign.theme || DEFAULT_THEME)) ?? THEMES[0];
                return (
                  <article
                    key={campaign.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => void openEntry(campaign)}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void openEntry(campaign);
                      }
                    }}
                    style={{ animationDelay: `${Math.min(index * 60, 300)}ms` }}
                    className="tp-camp orn-theme"
                    data-theme={campaign.theme || DEFAULT_THEME}
                  >
                    <CardOrnament theme={campaign.theme || DEFAULT_THEME} />
                    <div className="frame">
                      <CampaignScene theme={campaign.theme || DEFAULT_THEME} />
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
                    <div className="cap">
                      <span className="seal" aria-hidden="true"><small>Mesa</small>{String(index + 1).padStart(2, '0')}</span>
                      <div className="txt">
                        <h2>{campaign.name}</h2>
                        <p className={`role ${isGM ? 'gm' : ''}`}>{isGM ? 'Você é o Mestre' : 'Você é jogador'}</p>
                        <p className="meta">{cardTheme.label} · {participants} {participants === 1 ? 'participante' : 'participantes'}{campaign.lastSessionAt ? ` · jogada em ${new Date(campaign.lastSessionAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}` : ''}</p>
                      </div>
                    </div>
                    <p className={`blurb${campaign.recap ? '' : ' norecap'}`} title={campaign.recap || undefined}>{campaign.recap || 'Sem resumo'}</p>
                    <div className="foot">
                      <button
                        type="button"
                        onClick={(e) => copyInviteCode(e, campaign.code)}
                        title="Copiar código de convite"
                        className="tp-code"
                      >
                        <code>{campaign.code}</code>
                        <span>{copiedCode === campaign.code ? <><Icon node={Check} /> copiado</> : 'copiar'}</span>
                      </button>
                      <span className="open">Abrir <Icon node={ArrowRight} className="arr" /></span>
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
                <p className="lead">Um tabuleiro privado será criado, com um código para convidar seus jogadores. O tema pode ser trocado depois.</p>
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
                <div className="tp-field">
                  <span>Tema visual</span>
                  <ThemePicker value={newTheme} onChange={setNewTheme} disabled={actionBusy} />
                </div>
                <label className="tp-field">
                  <span>Tamanho do mapa</span>
                  <select value={newMap} onChange={(e) => setNewMap(e.target.value)} disabled={actionBusy} className="tp-input">
                    {MAP_PRESETS.map((m) => (
                      <option key={m.key} value={`${m.cols}x${m.rows}`}>{m.label} ({m.cols} × {m.rows}) - {m.hint}</option>
                    ))}
                  </select>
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

      {entryCampaign && (() => {
        const th = THEMES.find((t) => t.id === (entryCampaign.theme || DEFAULT_THEME)) ?? THEMES[0];
        const isGM = entryCampaign.role === 'GM';
        const style = { '--e-bg': th.swatch[0], '--e-panel': th.swatch[1], '--e-acc': th.swatch[2], '--e-acc2': th.swatch[3] } as React.CSSProperties;
        return (
          <div className="tp-modal-back" onClick={closeEntry}>
            <div role="dialog" aria-modal="true" aria-labelledby="entry-title" onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => { if (e.key === 'Escape') closeEntry(); }} className="tp-modal tp-entry" style={style}>
              <div className="tp-entry-hero">
                <i className="tp-entry-grid" aria-hidden="true" />
                <button type="button" className="tp-entry-x" onClick={closeEntry} aria-label="Fechar">×</button>
                <span className="tp-entry-theme">{th.label}</span>
                <span className={`tp-live ${entryStatus ? (entryStatus.live ? 'on' : 'off') : ''}`}>
                  <i />{entryStatus === null ? 'Verificando…' : entryStatus.live ? 'Sessão ao vivo' : isGM ? 'Sessão não iniciada' : 'Aguardando o Mestre'}
                </span>
                <h2 id="entry-title">{entryCampaign.name}</h2>
                <p>{th.tagline}</p>
              </div>
              <div className="tp-entry-body">
                <div className="tp-entry-row">
                  <span className={`tp-badge ${isGM ? 'gm' : ''}`}>{isGM ? 'Você é o Mestre' : 'Você é jogador'}</span>
                  <button type="button" className="tp-code" title="Copiar código de convite"
                    onClick={() => { void navigator.clipboard?.writeText(entryCampaign.code); setEntryCopied(true); setTimeout(() => setEntryCopied(false), 1500); }}>
                    <code>{entryCampaign.code}</code><span>{entryCopied ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
                <div className="tp-recap">
                  <div className="rh">
                    <h3 className="tp-h3">Última sessão</h3>
                  </div>
                  <p className="tp-lastsess">
                    {entryCampaign.lastSessionAt
                      ? <>Jogada em <b>{new Date(entryCampaign.lastSessionAt).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })}</b>{entryCampaign.lastSessionSecs ? <> · {fmtDuration(entryCampaign.lastSessionSecs)}</> : null}</>
                      : 'Nenhuma sessão jogada ainda.'}
                  </p>
                  {entryCampaign.recap ? (
                    <>
                      <p className="tp-recap-txt">{entryCampaign.recap}</p>
                      {entryCampaign.recapAt && <small className="tp-recap-when">Atualizado em {new Date(entryCampaign.recapAt).toLocaleDateString('pt-BR')}</small>}
                    </>
                  ) : (
                    <p className="tp-recap-empty">{isGM ? 'Sem resumo ainda. Escreva um em Configurações da campanha.' : 'O Mestre ainda não escreveu um resumo.'}</p>
                  )}
                </div>
                <h3 className="tp-h3">Na mesa ({entryMembers ? entryMembers.length : '…'})</h3>
                {entryMembers === null ? (
                  <div className="tp-members"><div className="tp-skel row" /><div className="tp-skel row" /></div>
                ) : (
                  <ul className="tp-members">
                    {entryMembers.map((m) => (
                      <li key={m.id}>
                        <span className="tp-avatar sm">{m.name.slice(0, 2).toUpperCase()}{entryStatus?.online.includes(m.id) && <i className="tp-on" title="Conectado agora" />}</span>
                        <span className="nm">{m.name}{m.id === user.id ? ' (você)' : ''}</span>
                        <span className={`tp-badge ${m.role === 'GM' ? 'gm' : ''}`}>{m.role === 'GM' ? 'Mestre' : 'Jogador'}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {entryError && <p className="tp-hint">{entryError}</p>}
              </div>
              <div className="tp-entry-foot">
                <button type="button" className="tp-btn ghost" onClick={closeEntry}>Cancelar</button>
                <button type="button" className="tp-btn primary" autoFocus onClick={confirmEntry}>Entrar agora <Icon node={ArrowRight} className="arr" /></button>
              </div>
            </div>
          </div>
        );
      })()}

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

              {managingCampaign.role === 'GM' && (
                <div className="tp-field">
                  <span>Tema visual</span>
                  <ThemePicker value={editTheme} onChange={setEditTheme} disabled={manageBusy} />
                  <div className="tp-inline" style={{ marginTop: '.6rem' }}>
                    <button
                      type="button"
                      className="tp-btn primary sm"
                      onClick={handleThemeSubmit}
                      disabled={manageBusy || editTheme === (managingCampaign.theme || DEFAULT_THEME)}
                    >
                      Aplicar tema
                    </button>
                  </div>
                </div>
              )}

              {managingCampaign.role === 'GM' && (
                <div className="tp-field">
                  <span>Resumo da última sessão</span>
                  <textarea className="tp-recap-in" rows={4} maxLength={1000} value={recapDraft} disabled={manageBusy}
                    onChange={(e) => setRecapDraft(e.target.value)}
                    placeholder="Recapitulando: o que aconteceu, onde o grupo parou, o que está em jogo…" />
                  <div className="tp-inline" style={{ marginTop: '.5rem', justifyContent: 'space-between' }}>
                    <small className="tp-hint" style={{ margin: 0 }}>{recapDraft.length}/1000</small>
                    <button type="button" className="tp-btn primary sm" onClick={() => void handleRecapSubmit()}
                      disabled={manageBusy || recapDraft === (managingCampaign.recap || '')}>Salvar resumo</button>
                  </div>
                </div>
              )}

              {managingCampaign.role === 'GM' && (
                <>
                <label className="tp-field">
                  <span>Tamanho dos novos cenários</span>
                  <select value={editMap} onChange={(e) => setEditMap(e.target.value)} className="tp-input">
                    {MAP_PRESETS.map((m) => (
                      <option key={m.key} value={`${m.cols}x${m.rows}`}>{m.label} ({m.cols} × {m.rows})</option>
                    ))}
                    {!MAP_PRESETS.some((m) => `${m.cols}x${m.rows}` === editMap) && <option value={editMap}>Personalizado ({editMap.replace('x', ' × ')})</option>}
                  </select>
                  <p className="tp-hint">Cada cenário pode ter outro tamanho depois, pelo botão “Tamanho” na board.</p>
                </label>
                <div className="tp-field">
                  <span>Ferramentas da mesa</span>
                  <p className="tp-hint">Escolha o que fica disponível na board desta campanha.</p>
                  <div className="tp-tools-grid">
                    {TOOL_INFO.map((t) => {
                      const on = editTools[t.key] !== false;
                      return (
                        <label key={t.key} className={`tp-tool${on ? ' on' : ''}`}>
                          <input type="checkbox" checked={on} disabled={manageBusy}
                            onChange={(e) => setEditTools((p) => ({ ...p, [t.key]: e.target.checked }))} />
                          <span className="tx"><b>{t.label}</b><small>{on ? t.desc : 'Desativada nesta campanha'}</small></span>
                          <span className="sw" aria-hidden="true" />
                        </label>
                      );
                    })}
                  </div>
                  <div className="tp-inline" style={{ marginTop: '.7rem' }}>
                    <button type="button" className="tp-btn primary sm" onClick={handleToolsSubmit}
                      disabled={manageBusy || JSON.stringify(draftSettings()) === JSON.stringify(normalizeSettings(managingCampaign.settings))}>
                      Salvar ferramentas
                    </button>
                  </div>
                </div>
                </>
              )}

              <div className="tp-invite-box">
                <div>
                  <p className="k">Código de convite</p>
                  <p className="v">{managingCampaign.code}</p>
                </div>
                <div className="tp-inline">
                  <button type="button" className="tp-btn ghost sm" onClick={(e) => copyInviteCode(e, managingCampaign.code)}>
                    {copiedCode === managingCampaign.code ? <>Copiado <Icon node={Check} /></> : 'Copiar'}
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

              {managingCampaign.role === 'GM' && (
                <div>
                  <h3 className="tp-h3">Backup</h3>
                  <p className="tp-hint">Baixe cenários, peões, documentos e fichas em um arquivo. Para criar uma cópia, use “Importar campanha” na tela inicial. Jogadores e mensagens do chat não vão no arquivo.</p>
                  <button type="button" className="tp-btn ghost" disabled={manageBusy} onClick={async () => {
                    setManageError('');
                    try { await onExportCampaign(managingCampaign); } catch (e) { setManageError(e instanceof Error ? e.message : 'Não foi possível exportar.'); }
                  }}>Exportar campanha</button>
                </div>
              )}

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
