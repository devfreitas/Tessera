import React, { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Check, KeyRound, Plus, Upload } from 'lucide';
import { Icon } from './Icon';
import { AppNav, Brand } from './AppNav';
import { CampaignCard } from './CampaignCard';
import { FogBackground } from './FogBackground';
import { ThemePicker } from './ThemePicker';
import { MAP_PRESETS } from '../shared/constants';
import { type CampaignSettings, TOOL_INFO, type ToolKey, normalizeSettings } from '../shared/settings';
import { THEMES, DEFAULT_THEME } from '../shared/themes';
import './portal.css';
import './app-shell.css';
import './home.css';
import './campaign.css';

export interface HomeUser {
  id: string;
  /** nome exibido: o apelido, quando há um */
  name: string;
  fullName?: string;
  nickname?: string;
  avatar?: string | null;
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
  avatar?: string | null;
  createdAt?: string;
}

export interface CampaignMemberItem {
  id: string;
  name: string;
  avatar?: string | null;
  role: 'GM' | 'PLAYER';
}

interface HomeScreenProps {
  user: HomeUser;
  onOpenLanding?: () => void;
  onAbout?: () => void;
  campaigns: CampaignItem[];
  isLoadingCampaigns: boolean;
  loadError: string;
  onRetryLoad: () => Promise<void>;
  onCreateCampaign: (name: string, theme: string, map?: { cols: number; rows: number }) => Promise<void>;
  onChangeTheme: (campaignId: string, theme: string) => Promise<void>;
  onSaveSettings: (campaignId: string, settings: CampaignSettings, applyMap?: boolean) => Promise<void>;
  onJoinCampaign: (code: string) => Promise<void>;
  onImportCampaign: (file: File) => Promise<void>;
  onExportCampaign: (campaign: CampaignItem) => Promise<void>;
  onOpenCampaign: (campaign: CampaignItem) => void;
  onEnterBoard: (campaign: CampaignItem) => void;
  /** ids das campanhas com sessão aberta agora */
  onFetchLive: () => Promise<string[]>;
  onRenameCampaign: (campaignId: string, name: string) => Promise<void>;
  onRegenerateCode: (campaignId: string) => Promise<string>;
  onFetchMembers: (campaignId: string) => Promise<CampaignMemberItem[]>;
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
  onAbout,
  campaigns,
  isLoadingCampaigns,
  loadError,
  onRetryLoad,
  onCreateCampaign,
  onJoinCampaign,
  onImportCampaign,
  onExportCampaign,
  onOpenCampaign,
  onEnterBoard,
  onFetchLive,
  onRenameCampaign,
  onChangeTheme,
  onSaveSettings,
  onRegenerateCode,
  onFetchMembers,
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
  const [liveIds, setLiveIds] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    const read = () => onFetchLive().then((ids) => { if (alive) setLiveIds(ids); }).catch(() => undefined);   // sem resposta, fica como estava
    void read();
    const timer = window.setInterval(() => { if (!document.hidden) void read(); }, 20000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [onFetchLive]);
  const [activeActionModal, setActiveActionModal] = useState<'none' | 'create' | 'join'>('none');
  const [editTheme, setEditTheme] = useState<string>(DEFAULT_THEME);
  const [newTheme, setNewTheme] = useState<string>(DEFAULT_THEME);
  const [newMap, setNewMap] = useState<string>('21x12');
  const [campaignName, setCampaignName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [roleFilter, setRoleFilter] = useState<'ALL' | 'GM' | 'PLAYER'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [managingCampaignId, setManagingCampaignId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [members, setMembers] = useState<CampaignMemberItem[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [editTools, setEditTools] = useState<Partial<Record<ToolKey, boolean>>>({});
  const [editMap, setEditMap] = useState<string>('21x12');
  const mapOf = (v: string) => { const [c, r] = v.split('x').map(Number); return c === 21 && r === 12 ? undefined : { cols: c, rows: r }; };
  const [confirmMap, setConfirmMap] = useState(false);
  const [manageBusy, setManageBusy] = useState(false);
  const [manageError, setManageError] = useState('');
  const [manageNotice, setManageNotice] = useState('');
  const [confirmDanger, setConfirmDanger] = useState(false);

  const importRef = useRef<HTMLInputElement>(null);
  // com um modal aberto, a página de trás não rola (nem pelo "scroll encadeado")
  const modalOpen = activeActionModal !== 'none' || managingCampaignId !== null;
  useEffect(() => {
    if (!modalOpen) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = prev; };
  }, [modalOpen]);
  const [recapDraft, setRecapDraft] = useState('');   // resumo da última sessão, editado nas configurações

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
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setActiveActionModal('none');
      setManagingCampaignId(null);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, []);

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
    setConfirmMap(false);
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
      await onSaveSettings(managingCampaign.id, normalizeSettings({ tools: editTools, map: managingCampaign.settings?.map }));
      setManageNotice('Ferramentas da mesa atualizadas. Quem estiver na mesa vê a mudança na hora.');
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao salvar as ferramentas.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleMapSubmit = async () => {
    if (!managingCampaign) return;
    setManageBusy(true); setManageError(''); setManageNotice(''); setConfirmMap(false);
    try {
      await onSaveSettings(managingCampaign.id, normalizeSettings({ tools: managingCampaign.settings?.tools, map: mapOf(editMap) }), true);
      setManageNotice('Tamanho do mapa aplicado a todos os cenários.');
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Não foi possível mudar o tamanho do mapa.');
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

  const firstName = user.nickname || user.name.trim().split(/\s+/)[0] || user.name;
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

  const importButton = (
    <button type="button" className="tc-btn line" onClick={() => importRef.current?.click()} disabled={actionBusy}><Icon node={Upload} size="15" /> Importar campanha</button>
  );
  const joinButton = <button type="button" className="tc-btn line" onClick={openJoin}><Icon node={KeyRound} size="15" /> Entrar com código</button>;

  return (
    <div className="tc-app tc-home">
      <FogBackground />
      <AppNav user={user} active="campaigns" onCampaigns={() => window.scrollTo({ top: 0, behavior: 'smooth' })} onAbout={onAbout} onLogout={() => void onLogout()} />

      <main className="tc-wrap tc-home-main">
        <input ref={importRef} type="file" accept=".json,application/json" hidden
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void onImportCampaign(f); }} />
        <div className="tc-home-head">
          <div>
            <h1>Suas <em>campanhas</em></h1>
            <p>Olá, {firstName}</p>
          </div>
          {(campaigns.length > 0 || isLoadingCampaigns) && (
            <div className="tc-home-cta">
              <button type="button" className="tc-btn fill" onClick={openCreate}>Nova campanha <Icon node={Plus} size="15" /></button>
              {joinButton}
              {importButton}
            </div>
          )}
        </div>

        {(feedbackError || feedbackNotice) && (
          <div role={feedbackError ? 'alert' : 'status'} className={`tc-banner-msg ${feedbackError ? 'err' : 'ok'}`}>
            <span>{feedbackError || feedbackNotice}</span>
            <button type="button" onClick={onClearFeedback} aria-label="Fechar aviso">×</button>
          </div>
        )}

        <section aria-label="Campanhas">
          {campaigns.length > 0 && (
            <div className="tc-toolbar">
              <div className="tc-filters" role="group" aria-label="Filtrar campanhas">
                {FILTERS.map((f) => (
                  <button key={f.key} type="button" aria-pressed={roleFilter === f.key} onClick={() => setRoleFilter(f.key)}>
                    {f.label} <small>{f.count}</small>
                  </button>
                ))}
              </div>
              <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Buscar campanha…" aria-label="Buscar campanha" className="tc-input" />
            </div>
          )}

          {isLoadingCampaigns && campaigns.length === 0 ? (
            <div className="tc-grid" aria-busy="true">
              {[0, 1, 2].map((i) => <div key={i} className="tc-card skeleton" />)}
            </div>
          ) : loadError ? (
            <div className="tc-empty tc-home-empty">
              <h2>Não foi possível carregar</h2>
              <p>{loadError}</p>
              <button type="button" className="tc-btn line" onClick={onRetryLoad}>Tentar novamente</button>
            </div>
          ) : campaigns.length === 0 ? (
            <div className="tc-empty tc-home-empty">
              <h2>Nenhuma campanha ainda</h2>
              <p>Crie uma como Mestre para preparar seus mapas, ou entre na mesa de outro Mestre com um código de convite.</p>
              <div className="tc-home-cta">
                <button type="button" className="tc-btn fill" onClick={openCreate}>Criar primeira campanha <Icon node={Plus} size="15" /></button>
                {joinButton}
                {importButton}
              </div>
            </div>
          ) : filteredCampaigns.length === 0 ? (
            <div className="tc-empty tc-home-empty">
              <h2>Nada encontrado</h2>
              <p>Nenhuma campanha corresponde ao filtro atual.</p>
              <button type="button" className="tc-btn line" onClick={() => { setRoleFilter('ALL'); setSearchQuery(''); }}>Limpar filtros</button>
            </div>
          ) : (
            <div className="tc-grid">
              {filteredCampaigns.map((campaign) => (
                <CampaignCard
                  key={campaign.id}
                  campaign={campaign}
                  seat={campaigns.indexOf(campaign) + 1}
                  copied={copiedCode === campaign.code}
                  live={liveIds.includes(campaign.id)}
                  onOpen={() => onOpenCampaign(campaign)}
                  onEnter={() => onEnterBoard(campaign)}
                  onManage={(e) => void openManageModal(e, campaign)}
                  onCopy={(e) => copyInviteCode(e, campaign.code)}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="tc-footer">
        <div className="tc-wrap">
          <Brand onClick={onOpenLanding} label="Tessera, página inicial" />
          <span>Código aberto · Licença MIT</span>
        </div>
      </footer>

      {/* os modais usam as classes `tp-` das folhas de estilo do portal */}
      <div className="tessera-portal tp-dashboard tc-modal-scope">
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

            <div className="tp-modal-body tp-campaign-settings">
              {(manageError || manageNotice) && (
                <div className={`tp-banner ${manageError ? 'err' : 'ok'} tp-settings-notice`}><span>{manageError || manageNotice}</span></div>
              )}

              {managingCampaign.role === 'GM' && (
                <>
                  <div className="tp-settings-profile">
                    <section className="tp-settings-section">
                      <h3 className="tp-settings-title">Nome da campanha</h3>
                      <form onSubmit={handleRenameSubmit} className="tp-field tp-settings-field">
                        <label className="tp-settings-label" htmlFor="campaign-settings-name">Nome</label>
                        <div className="tp-inline">
                          <input
                            id="campaign-settings-name"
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
                    </section>

                    <section className="tp-settings-section">
                      <h3 className="tp-settings-title">Resumo da última sessão</h3>
                      <textarea className="tp-recap-in" rows={4} maxLength={1000} value={recapDraft} disabled={manageBusy}
                        onChange={(e) => setRecapDraft(e.target.value)}
                        placeholder="Recapitulando: o que aconteceu, onde o grupo parou, o que está em jogo…" />
                      <div className="tp-inline tp-settings-recap-actions">
                        <small className="tp-hint">{recapDraft.length}/1000</small>
                        <button type="button" className="tp-btn primary sm" onClick={() => void handleRecapSubmit()}
                          disabled={manageBusy || recapDraft === (managingCampaign.recap || '')}>Salvar resumo</button>
                      </div>
                    </section>
                  </div>

                  <section className="tp-settings-section">
                    <h3 className="tp-settings-title">Tema visual</h3>
                    <ThemePicker value={editTheme} onChange={setEditTheme} disabled={manageBusy} />
                    <div className="tp-inline tp-settings-action">
                      <button
                        type="button"
                        className="tp-btn primary sm"
                        onClick={handleThemeSubmit}
                        disabled={manageBusy || editTheme === (managingCampaign.theme || DEFAULT_THEME)}
                      >
                        Aplicar tema
                      </button>
                    </div>
                  </section>

                  <section className="tp-settings-section">
                    <h3 className="tp-settings-title">Tamanho do mapa</h3>
                    <label className="tp-field tp-settings-field">
                      <span className="tp-settings-label">Vale para todos os cenários</span>
                      <select value={editMap} onChange={(e) => { setEditMap(e.target.value); setConfirmMap(false); }} disabled={manageBusy} className="tp-input">
                        {MAP_PRESETS.map((m) => (
                          <option key={m.key} value={`${m.cols}x${m.rows}`}>{m.label} ({m.cols} × {m.rows})</option>
                        ))}
                        {!MAP_PRESETS.some((m) => `${m.cols}x${m.rows}` === editMap) && <option value={editMap}>Personalizado ({editMap.replace('x', ' × ')})</option>}
                      </select>
                    </label>
                    {confirmMap && <p className="tp-hint" role="alert">Ao reduzir o mapa, a névoa, as áreas e os portais que ficarem fora são descartados, e os personagens são puxados para dentro.</p>}
                    <div className="tp-inline tp-settings-action">
                      {!confirmMap ? (
                        <button type="button" className="tp-btn primary sm" onClick={() => setConfirmMap(true)} disabled={manageBusy}>Aplicar tamanho</button>
                      ) : (
                        <>
                          <button type="button" className="tp-btn primary sm" onClick={() => void handleMapSubmit()} disabled={manageBusy}>Confirmar tamanho</button>
                          <button type="button" className="tp-btn ghost sm" onClick={() => setConfirmMap(false)} disabled={manageBusy}>Cancelar</button>
                        </>
                      )}
                    </div>
                  </section>

                  <section className="tp-settings-section tp-settings-wide">
                    <h3 className="tp-settings-title">Ferramentas da mesa</h3>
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
                    <div className="tp-inline tp-settings-action">
                      <button type="button" className="tp-btn primary sm" onClick={handleToolsSubmit}
                        disabled={manageBusy || JSON.stringify(normalizeSettings({ tools: editTools, map: managingCampaign.settings?.map })) === JSON.stringify(normalizeSettings(managingCampaign.settings))}>
                        Salvar ferramentas
                      </button>
                    </div>
                  </section>
                </>
              )}

              <section className="tp-settings-section">
                <h3 className="tp-settings-title">Convite</h3>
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
              </section>

              <section className="tp-settings-section">
                <h3 className="tp-settings-title">Participantes ({loadingMembers ? '…' : members.length})</h3>
                {loadingMembers ? (
                  <div className="tp-members"><div className="tp-skel row" /><div className="tp-skel row" /></div>
                ) : (
                  <ul className="tp-members">
                    {members.map((member) => (
                      <li key={member.id}>
                        <span className="tp-avatar sm">{member.avatar ? <img src={member.avatar} alt="" style={{ width: '100%', height: '100%', borderRadius: 'inherit', objectFit: 'cover' }} /> : member.name.slice(0, 2).toUpperCase()}</span>
                        <span className="nm">{member.name}{member.id === user.id ? ' (você)' : ''}</span>
                        <span className={`tp-badge ${member.role === 'GM' ? 'gm' : ''}`}>{member.role === 'GM' ? 'Mestre' : 'Jogador'}</span>
                        {managingCampaign.role === 'GM' && member.id !== user.id && (
                          <button type="button" className="tp-danger-link" onClick={() => handleKickMember(member)} disabled={manageBusy}>Remover</button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {managingCampaign.role === 'GM' && (
                <section className="tp-settings-section">
                  <h3 className="tp-settings-title">Backup</h3>
                  <p className="tp-hint">Baixe cenários, peões, documentos e fichas em um arquivo. Para criar uma cópia, use “Importar campanha” na tela inicial. Jogadores e mensagens do chat não vão no arquivo.</p>
                  <button type="button" className="tp-btn ghost" disabled={manageBusy} onClick={async () => {
                    setManageError('');
                    try { await onExportCampaign(managingCampaign); } catch (e) { setManageError(e instanceof Error ? e.message : 'Não foi possível exportar.'); }
                  }}>Exportar campanha</button>
                </section>
              )}

              <section className="tp-settings-section tp-settings-wide tp-danger-zone">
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
              </section>
            </div>
          </div>
        </div>
      )}

      </div>
    </div>
  );
};
