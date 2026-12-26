import React, { useEffect, useMemo, useRef, useState } from 'react';
import { KeyRound, Plus, Upload } from 'lucide';
import { Icon } from '../components/common/Icon';
import { AppNav, Brand } from '../components/common/AppNav';
import { CampaignCard } from '../components/campaign/CampaignCard';
import { CreateCampaignModal } from '../components/campaign/CreateCampaignModal';
import { JoinCampaignModal } from '../components/campaign/JoinCampaignModal';
import { ManageCampaignModal, type ManageCampaignActions } from '../components/campaign/ManageCampaignModal';
import { FogBackground } from '../components/common/FogBackground';
import type { CampaignItem, HomeUser } from '../app/types';

interface HomeScreenProps extends ManageCampaignActions {
  user: HomeUser;
  onOpenLanding?: () => void;
  onAbout?: () => void;
  campaigns: CampaignItem[];
  isLoadingCampaigns: boolean;
  loadError: string;
  onRetryLoad: () => Promise<void>;
  onCreateCampaign: (name: string, theme: string, map?: { cols: number; rows: number }) => Promise<void>;
  onJoinCampaign: (code: string) => Promise<void>;
  onImportCampaign: (file: File) => Promise<void>;
  onOpenCampaign: (campaign: CampaignItem) => void;
  onEnterBoard: (campaign: CampaignItem) => void;
  /** ids das campanhas com sessão aberta agora */
  onFetchLive: () => Promise<string[]>;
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
  onOpenCampaign,
  onEnterBoard,
  onFetchLive,
  onLogout,
  actionBusy,
  feedbackError,
  feedbackNotice,
  onClearFeedback,
  ...manageActions
}) => {
  const [liveIds, setLiveIds] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    const read = () =>
      onFetchLive()
        .then((ids) => {
          if (alive) setLiveIds(ids);
        })
        .catch(() => undefined); // sem resposta, fica como estava
    void read();
    const timer = window.setInterval(() => {
      if (!document.hidden) void read();
    }, 20000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [onFetchLive]);
  const [activeActionModal, setActiveActionModal] = useState<'none' | 'create' | 'join'>('none');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'GM' | 'PLAYER'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [managingCampaignId, setManagingCampaignId] = useState<string | null>(null);

  const importRef = useRef<HTMLInputElement>(null);
  // com um modal aberto, a página de trás não rola (nem pelo "scroll encadeado")
  const modalOpen = activeActionModal !== 'none' || managingCampaignId !== null;
  useEffect(() => {
    if (!modalOpen) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = prev;
    };
  }, [modalOpen]);
  const managingCampaign = campaigns.find((c) => c.id === managingCampaignId) || null;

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

  const openManageModal = (e: React.MouseEvent, campaign: CampaignItem) => {
    e.stopPropagation();
    onClearFeedback();
    setManagingCampaignId(campaign.id);
  };

  const firstName = user.nickname || user.name.trim().split(/\s+/)[0] || user.name;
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

  const openCreate = () => {
    onClearFeedback();
    setActiveActionModal('create');
  };
  const openJoin = () => {
    onClearFeedback();
    setActiveActionModal('join');
  };

  const importButton = (
    <button type="button" className="tc-btn line" onClick={() => importRef.current?.click()} disabled={actionBusy}>
      <Icon node={Upload} size="15" /> Importar campanha
    </button>
  );
  const joinButton = (
    <button type="button" className="tc-btn line" onClick={openJoin}>
      <Icon node={KeyRound} size="15" /> Entrar com código
    </button>
  );

  return (
    <div className="tc-app tc-home">
      <FogBackground />
      <AppNav
        user={user}
        active="campaigns"
        onCampaigns={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onAbout={onAbout}
        onLogout={() => void onLogout()}
      />

      <main className="tc-wrap tc-home-main">
        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void onImportCampaign(f);
          }}
        />
        <div className="tc-home-head">
          <div>
            <h1>
              Suas <em>campanhas</em>
            </h1>
            <p>Olá, {firstName}</p>
          </div>
          {(campaigns.length > 0 || isLoadingCampaigns) && (
            <div className="tc-home-cta">
              <button type="button" className="tc-btn fill" onClick={openCreate}>
                Nova campanha <Icon node={Plus} size="15" />
              </button>
              {joinButton}
              {importButton}
            </div>
          )}
        </div>

        {(feedbackError || feedbackNotice) && (
          <div role={feedbackError ? 'alert' : 'status'} className={`tc-banner-msg ${feedbackError ? 'err' : 'ok'}`}>
            <span>{feedbackError || feedbackNotice}</span>
            <button type="button" onClick={onClearFeedback} aria-label="Fechar aviso">
              ×
            </button>
          </div>
        )}

        <section aria-label="Campanhas">
          {campaigns.length > 0 && (
            <div className="tc-toolbar">
              <div className="tc-filters" role="group" aria-label="Filtrar campanhas">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={roleFilter === f.key}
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
                className="tc-input"
              />
            </div>
          )}

          {isLoadingCampaigns && campaigns.length === 0 ? (
            <div className="tc-grid" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="tc-card skeleton" />
              ))}
            </div>
          ) : loadError ? (
            <div className="tc-empty tc-home-empty">
              <h2>Não foi possível carregar</h2>
              <p>{loadError}</p>
              <button type="button" className="tc-btn line" onClick={onRetryLoad}>
                Tentar novamente
              </button>
            </div>
          ) : campaigns.length === 0 ? (
            <div className="tc-empty tc-home-empty">
              <h2>Nenhuma campanha ainda</h2>
              <p>
                Crie uma como Mestre para preparar seus mapas, ou entre na mesa de outro Mestre com um código de
                convite.
              </p>
              <div className="tc-home-cta">
                <button type="button" className="tc-btn fill" onClick={openCreate}>
                  Criar primeira campanha <Icon node={Plus} size="15" />
                </button>
                {joinButton}
                {importButton}
              </div>
            </div>
          ) : filteredCampaigns.length === 0 ? (
            <div className="tc-empty tc-home-empty">
              <h2>Nada encontrado</h2>
              <p>Nenhuma campanha corresponde ao filtro atual.</p>
              <button
                type="button"
                className="tc-btn line"
                onClick={() => {
                  setRoleFilter('ALL');
                  setSearchQuery('');
                }}
              >
                Limpar filtros
              </button>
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
                  onManage={(e) => openManageModal(e, campaign)}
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
        {activeActionModal === 'create' && (
          <CreateCampaignModal
            busy={actionBusy}
            onCreate={onCreateCampaign}
            onClose={() => setActiveActionModal('none')}
          />
        )}
        {activeActionModal === 'join' && (
          <JoinCampaignModal busy={actionBusy} onJoin={onJoinCampaign} onClose={() => setActiveActionModal('none')} />
        )}
        {managingCampaign && (
          <ManageCampaignModal
            key={managingCampaign.id}
            campaign={managingCampaign}
            userId={user.id}
            copiedCode={copiedCode}
            onCopy={copyInviteCode}
            onClose={() => setManagingCampaignId(null)}
            {...manageActions}
          />
        )}
      </div>
    </div>
  );
};
