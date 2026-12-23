import { applyMotionPreference, reducedMotion } from './motion';
import { PublicPage } from './components/PublicPages';
import type { SectionId } from './components/SiteChrome';
import { viewTransition } from './transition';
import type { CampaignSettings } from './shared/settings';
import { PAGE_PATHS, type PageId, pagePath } from './siteConfig';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import boardMarkup from './board/board.html?raw';
import './index.css';
import './components/tessera-refresh.css';
import './components/redesign-system.css';
import './components/landing-refinement.css';
import { AuthPayload, AuthScreen } from './components/AuthScreen';
import {
  CampaignItem,
  CampaignMemberItem,
  HomeScreen,
  HomeUser,
} from './components/HomeScreen';
import { LandingScreen } from './components/LandingScreen';
import { CampaignDetailScreen } from './components/CampaignDetailScreen';
import { CampaignArchiveScreen, type ArchiveEntryInput, type CampaignArchiveEntry } from './components/CampaignArchiveScreen';
import { NotFoundScreen } from './components/NotFoundScreen';
import { TesseraMark } from './components/TesseraLogo';
import { ProfileContext } from './components/profileContext';
import { ProfileDialog, type ProfileInput } from './components/ProfileDialog';
import './components/cinema-world.css';

const api = async <T,>(url: string, options: RequestInit = {}): Promise<T> => {
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((data as { message?: string })?.message || 'Não foi possível concluir a operação.');
  }
  return data as T;
};

type ScreenState = 'loading' | 'landing' | 'auth' | 'dashboard' | 'campaign' | 'archive' | 'game' | 'page' | 'notfound';

const KNOWN_PATHS = new Set(['/', '/inicio', '/entrar', '/login', '/criar-conta', '/cronicas']);
const parseCampaignRoute = (path: string): { id: string; archive: boolean } | null => {
  const match = path.match(/^\/cronicas\/([0-9a-f-]{36})(\/documentos)?$/i);
  return match ? { id: match[1], archive: Boolean(match[2]) } : null;
};
const isKnownPath = (path: string) => KNOWN_PATHS.has(path) || Boolean(PAGE_PATHS[path]) || Boolean(parseCampaignRoute(path));

function App() {
  const [user, setUser] = useState<HomeUser | null>(null);
  const [leaving, setLeaving] = useState(false);   // animação de "fechar a board" antes de voltar às Crônicas
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);
  const [pendingCampaignPath, setPendingCampaignPath] = useState<string | null>(null);
  const [screen, setScreenRaw] = useState<ScreenState>('loading');
  // telas públicas trocam com transição; a entrada na mesa (board) é direta
  const setScreen = useCallback((v: ScreenState | ((p: ScreenState) => ScreenState)) => {
    if (v === 'game' || v === 'loading') setScreenRaw(v);
    else viewTransition(() => setScreenRaw(v));
  }, []);
  const [page, setPage] = useState<PageId>('sobre');
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup'>('signin');
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(() => {
    const code = new URLSearchParams(location.search).get('sala');
    return code ? code.toUpperCase() : null;
  });

  const [profileOpen, setProfileOpen] = useState(false);
  const openProfile = useCallback(() => setProfileOpen(true), []);

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState(false);
  const [campaignsLoadError, setCampaignsLoadError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackNotice, setFeedbackNotice] = useState('');

  const refreshCampaigns = useCallback(async () => {
    setIsLoadingCampaigns(true);
    setCampaignsLoadError('');
    try {
      const result = await api<{ campaigns: CampaignItem[] }>('/api/campaigns');
      setCampaigns(result.campaigns);
      return result.campaigns;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Erro ao buscar campanhas.';
      setCampaignsLoadError(msg);
      return null;
    } finally {
      setIsLoadingCampaigns(false);
    }
  }, []);

  const navigateToAuth = (mode: 'signin' | 'signup') => {
    setAuthError('');
    setAuthInitialMode(mode);
    setScreen('auth');
    const path = mode === 'signup' ? '/criar-conta' : '/entrar';
    if (location.pathname !== path) {
      history.pushState({}, '', path);
    }
  };

  const openLanding = () => {
    setAuthError('');
    setScreen('landing');
    const target = user ? '/inicio' : '/';
    if (location.pathname !== target || location.search) history.pushState({}, '', target);
    window.scrollTo({ top: 0 });
  };


  // botão voltar/avançar do navegador entre as páginas públicas e o resto
  const userRef = useRef(user);
  userRef.current = user;
  const campaignsRef = useRef(campaigns);
  campaignsRef.current = campaigns;
  useEffect(() => {
    const onPop = () => {
      const path = location.pathname.toLowerCase();
      const id = PAGE_PATHS[path];
      const campaignRoute = parseCampaignRoute(path);
      if (campaignRoute && userRef.current) {
        const found = campaignsRef.current.find((campaign) => campaign.id === campaignRoute.id);
        if (found) {
          setActiveCampaignId(found.id);
          setScreen(campaignRoute.archive ? 'archive' : 'campaign');
          window.scrollTo({ top: 0 });
        } else {
          history.replaceState({}, '', '/cronicas');
          setScreen('dashboard');
        }
      } else if (id) {
        setPage(id);
        setScreen('page');
        window.scrollTo({ top: 0 });
      } else if (!isKnownPath(path) && !new URLSearchParams(location.search).get('sala')) {
        setScreen('notfound');
      } else if (path === '/inicio' || (path === '/' && !userRef.current)) {
        setScreen('landing');
      } else if (path === '/entrar' || path === '/login') {
        setAuthInitialMode('signin');
        setScreen('auth');
      } else if (path === '/criar-conta') {
        setAuthInitialMode('signup');
        setScreen('auth');
      } else if (path === '/cronicas' && userRef.current) {
        setScreen('dashboard');
      } else {
        setScreen((prev) => (prev === 'page' || prev === 'notfound' ? (userRef.current ? 'dashboard' : 'landing') : prev));
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigateToPage = (id: PageId) => {
    viewTransition(() => { setPage(id); setScreenRaw('page'); window.scrollTo({ top: 0 }); });
    if (location.pathname !== pagePath(id)) history.pushState({}, '', pagePath(id));
  };

  const openSection = (id: SectionId) => {
    openLanding();
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  };

  const navigateToDashboard = () => {
    setScreen('dashboard');
    if (location.pathname !== '/cronicas') {
      history.pushState({}, '', '/cronicas');
    }
    if (campaigns.length === 0 && !isLoadingCampaigns) {
      void refreshCampaigns();
    }
  };

  const navigateToCampaign = (campaign: CampaignItem) => {
    setActiveCampaignId(campaign.id);
    setScreen('campaign');
    const target = `/cronicas/${campaign.id}`;
    if (location.pathname !== target) history.pushState({}, '', target);
    window.scrollTo({ top: 0 });
  };

  const navigateToArchive = (campaign: CampaignItem) => {
    setActiveCampaignId(campaign.id);
    setScreen('archive');
    const target = `/cronicas/${campaign.id}/documentos`;
    if (location.pathname !== target) history.pushState({}, '', target);
    window.scrollTo({ top: 0 });
  };

  const returnToCampaign = () => {
    const campaign = campaigns.find((item) => item.id === activeCampaignId);
    if (campaign) navigateToCampaign(campaign);
    else navigateToDashboard();
  };

  useEffect(() => {
    let alive = true;
    const path = location.pathname.toLowerCase();
    const inviteCode = new URLSearchParams(location.search).get('sala');

    api<{ user: HomeUser }>('/api/auth/me')
      .then(async (result) => {
        if (!alive) return;
        setUser(result.user);
        if (!isKnownPath(path) && !inviteCode) {
          setScreen('notfound');
          return;
        }
        if (PAGE_PATHS[path]) { setPage(PAGE_PATHS[path]); setScreen('page'); return; }
        const list = await api<{ campaigns: CampaignItem[] }>('/api/campaigns');
        if (!alive) return;
        setCampaigns(list.campaigns);

        const campaignRoute = parseCampaignRoute(path);
        if (campaignRoute) {
          const found = list.campaigns.find((campaign) => campaign.id === campaignRoute.id);
          if (found) {
            setActiveCampaignId(found.id);
            setScreen(campaignRoute.archive ? 'archive' : 'campaign');
            return;
          }
          setFeedbackError('Você não participa desta campanha ou ela não existe.');
          history.replaceState({}, '', '/cronicas');
          setScreen('dashboard');
          return;
        }

        if (inviteCode) {
          const found = list.campaigns.find(
            (c) => c.code.toUpperCase() === inviteCode.toUpperCase()
          );
          if (found) {
            setPendingInviteCode(null);
            setScreen('game');
            return;
          }
          setFeedbackError(
            `Você ainda não participa da sala ${inviteCode.toUpperCase()}. Clique em “Ingressar por Selo” para entrar.`
          );
          history.replaceState({}, '', '/cronicas');
        } else if (path === '/inicio') {
          setScreen('landing');
          return;
        } else if (path === '/' || path === '/entrar' || path === '/criar-conta') {
          history.replaceState({}, '', '/cronicas');
        }

        setScreen('dashboard');
      })
      .catch(() => {
        if (!alive) return;
        if (parseCampaignRoute(path)) {
          setPendingCampaignPath(path);
          setAuthInitialMode('signin');
          setScreen('auth');
          return;
        }
        if (!isKnownPath(path) && !inviteCode) {
          setScreen('notfound');
        } else if (PAGE_PATHS[path]) {
          setPage(PAGE_PATHS[path]);
          setScreen('page');
        } else if (inviteCode) {
          setAuthInitialMode('signin');
          setScreen('auth');
        } else if (path === '/criar-conta') {
          setAuthInitialMode('signup');
          setScreen('auth');
        } else if (path === '/entrar' || path === '/login') {
          setAuthInitialMode('signin');
          setScreen('auth');
        } else {
          setScreen('landing');
        }
      });

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (screen !== 'game') return;
    let cancelled = false;
    const openCampaignArchive = () => {
      const code = new URLSearchParams(location.search).get('sala')?.toUpperCase();
      const campaign = campaignsRef.current.find((item) => item.code.toUpperCase() === code);
      if (campaign) location.assign(`/cronicas/${campaign.id}/documentos`);
    };
    window.addEventListener('tessera:open-campaign-archive', openCampaignArchive);
    import('./board/index')
      .then((m) => {
        if (!cancelled) m.startBoard();
      })
      .catch((err) => {
        console.error('[TESSERA] Falha ao iniciar tabuleiro:', err);
        if (!cancelled) {
          setFeedbackError(
            'Não foi possível carregar o tabuleiro: ' +
              (err instanceof Error ? err.message : String(err))
          );
          navigateToDashboard();
        }
      });
    return () => {
      cancelled = true;
      window.removeEventListener('tessera:open-campaign-archive', openCampaignArchive);
    };
  }, [screen]);

  const handleAuthSubmit = async (payload: AuthPayload) => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const endpoint =
        payload.mode === 'signup' ? '/api/auth/signup' : '/api/auth/signin';
      const body =
        payload.mode === 'signup'
          ? { name: payload.name, email: payload.email, password: payload.password }
          : { email: payload.email, password: payload.password };

      const result = await api<{ user: HomeUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setUser(result.user);
      const list = await refreshCampaigns();

      if (pendingCampaignPath && list) {
        const route = parseCampaignRoute(pendingCampaignPath);
        const requested = route ? list.find((campaign) => campaign.id === route.id) : null;
        if (route && requested) {
          setActiveCampaignId(requested.id);
          setPendingCampaignPath(null);
          history.replaceState({}, '', pendingCampaignPath);
          setScreen(route.archive ? 'archive' : 'campaign');
          return;
        }
        setPendingCampaignPath(null);
      }

      if (pendingInviteCode && list) {
        const found = list.find(
          (c) => c.code.toUpperCase() === pendingInviteCode.toUpperCase()
        );
        if (found) {
          setPendingInviteCode(null);
          history.replaceState({}, '', `/?sala=${encodeURIComponent(found.code)}`);
          setScreen('game');
          return;
        }
        setFeedbackError(
          `Informe o selo ${pendingInviteCode} em “Ingressar por Selo” para entrar nesta mesa.`
        );
        setPendingInviteCode(null);
      }

      navigateToDashboard();
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Erro inesperado ao autenticar.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCreateCampaign = async (name: string, theme: string, map?: { cols: number; rows: number }) => {
    setActionBusy(true);
    setFeedbackError('');
    setFeedbackNotice('');
    try {
      const result = await api<{ campaign: CampaignItem }>('/api/campaigns', {
        method: 'POST',
        body: JSON.stringify({ name, theme, ...(map ? { settings: { tools: {}, map } } : {}) }),
      });
      setCampaigns((prev) => [result.campaign, ...prev]);
      setFeedbackNotice(
        `Campanha “${result.campaign.name}” criada. Código de acesso: ${result.campaign.code}`
      );
    } catch (e) {
      setFeedbackError(
        e instanceof Error ? e.message : 'Não foi possível criar a campanha.'
      );
      throw e;
    } finally {
      setActionBusy(false);
    }
  };

  const handleJoinCampaign = async (code: string) => {
    setActionBusy(true);
    setFeedbackError('');
    setFeedbackNotice('');
    try {
      const result = await api<{ campaign: CampaignItem }>('/api/campaigns/join', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      await refreshCampaigns();
      setFeedbackNotice(`Você ingressou na campanha “${result.campaign.name}”.`);
    } catch (e) {
      setFeedbackError(
        e instanceof Error ? e.message : 'Não foi possível entrar na campanha.'
      );
      throw e;
    } finally {
      setActionBusy(false);
    }
  };

  const handleRenameCampaign = async (campaignId: string, name: string) => {
    const result = await api<{ campaign: { id: string; name: string; code: string } }>(
      `/api/campaigns/${encodeURIComponent(campaignId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      }
    );
    setCampaigns((prev) =>
      prev.map((c) => (c.id === campaignId ? { ...c, name: result.campaign.name } : c))
    );
  };

  const handleImportCampaign = async (file: File) => {
    setActionBusy(true);
    setFeedbackError('');
    setFeedbackNotice('');
    try {
      if (file.size > 24 * 1024 * 1024) throw new Error('Arquivo grande demais (máximo 24 MB).');
      let parsed: unknown;
      try { parsed = JSON.parse(await file.text()); } catch { throw new Error('Este arquivo não é uma campanha do Tessera.'); }
      const result = await api<{ campaign: CampaignItem }>('/api/campaigns/import', { method: 'POST', body: JSON.stringify(parsed) });
      setCampaigns((prev) => [result.campaign, ...prev]);
      setFeedbackNotice(`Campanha “${result.campaign.name}” importada. Código de acesso: ${result.campaign.code}`);
    } catch (e) {
      setFeedbackError(e instanceof Error ? e.message : 'Não foi possível importar a campanha.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleExportCampaign = async (campaign: CampaignItem) => {
    const data = await api<unknown>(`/api/campaigns/${encodeURIComponent(campaign.id)}/export`);
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = campaign.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'campanha';
    a.href = url;
    a.download = `${slug}.tessera.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleChangeTheme = async (campaignId: string, theme: string) => {
    await api(`/api/campaigns/${encodeURIComponent(campaignId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ theme }),
    });
    setCampaigns((prev) => prev.map((c) => (c.id === campaignId ? { ...c, theme } : c)));
  };

  const handleSaveSettings = async (campaignId: string, settings: CampaignSettings, applyMap = false) => {
    await api(`/api/campaigns/${encodeURIComponent(campaignId)}`, { method: 'PATCH', body: JSON.stringify({ settings, applyMap }) });
    setCampaigns((prev) => prev.map((c) => (c.id === campaignId ? { ...c, settings } : c)));
  };

  const handleRegenerateCode = async (campaignId: string) => {
    const result = await api<{ code: string }>(
      `/api/campaigns/${encodeURIComponent(campaignId)}/regenerate-code`,
      { method: 'POST' }
    );
    setCampaigns((prev) =>
      prev.map((c) => (c.id === campaignId ? { ...c, code: result.code } : c))
    );
    return result.code;
  };

  const handleFetchMembers = useCallback(async (campaignId: string) => {
    const result = await api<{ members: CampaignMemberItem[] }>(
      `/api/campaigns/${encodeURIComponent(campaignId)}/members`
    );
    return result.members;
  }, []);

  const handleFetchStatus = useCallback((campaignId: string) =>
    api<{ live: boolean; online: string[] }>(`/api/campaigns/${encodeURIComponent(campaignId)}/status`), []);

  const handleSaveRecap = async (campaignId: string, recap: string) => {
    const r = await api<{ campaign: { recap: string; recapAt: string | null } }>(`/api/campaigns/${encodeURIComponent(campaignId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ recap }),
    });
    setCampaigns((prev) => prev.map((c) => (c.id === campaignId ? { ...c, recap: r.campaign.recap, recapAt: r.campaign.recapAt } : c)));
  };

  const handleFetchArchiveEntries = useCallback(async (campaignId: string) => {
    const result = await api<{ entries: CampaignArchiveEntry[] }>(`/api/campaigns/${encodeURIComponent(campaignId)}/archive`);
    return result.entries;
  }, []);

  const handleCreateArchiveEntry = useCallback(async (campaignId: string, input: ArchiveEntryInput) => {
    const result = await api<{ entry: CampaignArchiveEntry }>(`/api/campaigns/${encodeURIComponent(campaignId)}/archive`, { method: 'POST', body: JSON.stringify(input) });
    return result.entry;
  }, []);

  const handleUpdateArchiveEntry = useCallback(async (campaignId: string, entryId: string, input: ArchiveEntryInput) => {
    const result = await api<{ entry: CampaignArchiveEntry }>(`/api/campaigns/${encodeURIComponent(campaignId)}/archive/${encodeURIComponent(entryId)}`, { method: 'PATCH', body: JSON.stringify(input) });
    return result.entry;
  }, []);

  const handleDeleteArchiveEntry = useCallback(async (campaignId: string, entryId: string) => {
    await api(`/api/campaigns/${encodeURIComponent(campaignId)}/archive/${encodeURIComponent(entryId)}`, { method: 'DELETE' });
  }, []);

  const handleFetchArchiveVersion = useCallback(async (campaignId: string) =>
    (await api<{ version: string }>(`/api/campaigns/${encodeURIComponent(campaignId)}/archive/version`)).version, []);

  const handleSaveAvatar = async (campaignId: string, avatar: string | null) => {
    const r = await api<{ avatar: string | null }>(`/api/campaigns/${encodeURIComponent(campaignId)}/avatar`, { method: 'PUT', body: JSON.stringify({ avatar }) });
    setCampaigns((prev) => prev.map((c) => (c.id === campaignId ? { ...c, avatar: r.avatar } : c)));
  };

  const handleRemoveMember = async (campaignId: string, memberUserId: string) => {
    await api(
      `/api/campaigns/${encodeURIComponent(campaignId)}/members/${encodeURIComponent(
        memberUserId
      )}`,
      { method: 'DELETE' }
    );
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === campaignId
          ? { ...c, memberCount: Math.max(1, (c.memberCount || 1) - 1) }
          : c
      )
    );
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    await api(`/api/campaigns/${encodeURIComponent(campaignId)}`, {
      method: 'DELETE',
    });
    setCampaigns((prev) => prev.filter((c) => c.id !== campaignId));
    setFeedbackNotice('Campanha excluída permanentemente.');
  };

  const handleLeaveCampaign = async (campaignId: string) => {
    await api(`/api/campaigns/${encodeURIComponent(campaignId)}/leave`, {
      method: 'DELETE',
    });
    setCampaigns((prev) => prev.filter((c) => c.id !== campaignId));
    setFeedbackNotice('Você saiu da campanha.');
  };

  const handleSaveProfile = async (input: ProfileInput) => {
    const result = await api<{ user: HomeUser }>('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(input) });
    setUser(result.user);
  };

  /** telas logadas: o menu da conta abre o perfil por cima delas */
  const withProfile = (screenNode: React.ReactNode, current: HomeUser) => (
    <ProfileContext.Provider value={openProfile}>
      {screenNode}
      {profileOpen && <ProfileDialog user={current} onSave={handleSaveProfile} onClose={() => setProfileOpen(false)} />}
    </ProfileContext.Provider>
  );

  const handleLogout = async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setCampaigns([]);
      setFeedbackError('');
      setFeedbackNotice('');
      setAuthError('');
      setScreen('landing');
      history.replaceState({}, '', '/');
    }
  };

  const handleEnterCampaign = (campaign: CampaignItem) => {
    history.pushState({}, '', `/?sala=${encodeURIComponent(campaign.code)}`);
    setScreen('game');
  };

  if (screen === 'loading') {
    return (
      <div className="tessera-portal min-h-screen ts-grimoire-bg flex flex-col items-center justify-center gap-4">
        <TesseraMark className="w-10 h-10 animate-pulse" />
        <p className="text-xs uppercase tracking-[0.24em] text-[#B5AB9B]">
          Preparando TESSERA…
        </p>
      </div>
    );
  }

  if (screen === 'game') {
    if (typeof window !== 'undefined' && user?.name) {
      (window as unknown as { __TESSERA_USER_NAME?: string }).__TESSERA_USER_NAME = user.name;
      try { localStorage.setItem('tessera:userName', user.name); } catch {}
    }
    return (
      <>
        <button
          className="leave-game"
          aria-label="Voltar para as Crônicas"
          title="Voltar para as Crônicas"
          disabled={leaving}
          onClick={() => {
            if (leaving) return;
            const calm = reducedMotion();
            if (calm) { location.href = '/cronicas'; return; }
            setLeaving(true);
            window.setTimeout(() => { location.href = '/cronicas'; }, 820);
          }}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5" /><path d="M11 6l-6 6 6 6" /></svg>
        </button>
        {leaving && (
          <div className="board-closing" aria-hidden="true">
            <i className="bc-l" /><i className="bc-r" /><b className="bc-seam" /><span className="bc-gem" />
          </div>
        )}
        <div
          id="legacy-app"
          className="min-h-screen w-full bg-tera-bg text-tera-text"
          dangerouslySetInnerHTML={{ __html: boardMarkup }}
        />
      </>
    );
  }

  if (screen === 'landing') {
    return (
      <LandingScreen
        isAuthenticated={Boolean(user)}
        userName={user ? user.nickname || user.name.split(/\s+/)[0] : undefined}
        onGoSignIn={() => navigateToAuth('signin')}
        onGoSignUp={() => navigateToAuth('signup')}
        onGoDashboard={navigateToDashboard}
        onOpenPage={navigateToPage}
      />
    );
  }

  const activeCampaign = campaigns.find((campaign) => campaign.id === activeCampaignId) || null;

  if ((screen === 'campaign' || screen === 'archive') && activeCampaign && user) {
    if (screen === 'campaign') {
      return withProfile(
        <CampaignDetailScreen
          campaign={activeCampaign}
          user={user}
          onBack={navigateToDashboard}
          onAbout={() => navigateToPage('sobre')}
          onLogout={handleLogout}
          onOpenArchive={() => navigateToArchive(activeCampaign)}
          onEnterBoard={() => handleEnterCampaign(activeCampaign)}
          onFetchMembers={handleFetchMembers}
          onFetchStatus={handleFetchStatus}
          onFetchEntries={handleFetchArchiveEntries}
          onSaveRecap={handleSaveRecap}
          onSaveAvatar={handleSaveAvatar}
        />,
        user,
      );
    }
    return withProfile(
      <CampaignArchiveScreen
        campaign={activeCampaign}
        user={user}
        onBack={returnToCampaign}
        onCampaigns={navigateToDashboard}
        onAbout={() => navigateToPage('sobre')}
        onLogout={handleLogout}
        onFetchVersion={handleFetchArchiveVersion}
        onEnterBoard={() => handleEnterCampaign(activeCampaign)}
        onFetchEntries={handleFetchArchiveEntries}
        onCreateEntry={handleCreateArchiveEntry}
        onUpdateEntry={handleUpdateArchiveEntry}
        onDeleteEntry={handleDeleteArchiveEntry}
      />,
      user,
    );
  }

  if (screen === 'notfound') {
    return (
      <NotFoundScreen
        isAuthenticated={Boolean(user)}
        onGoLanding={openLanding}
        onGoDashboard={navigateToDashboard}
        onOpenPage={navigateToPage}
        onOpenSection={openSection}
      />
    );
  }

  if (screen === 'page') {
    return (
      <PublicPage
        page={page}
        isAuthenticated={Boolean(user)}
        viewer={user ? { name: user.fullName || user.name, email: user.email } : null}
        onGoSignIn={() => navigateToAuth('signin')}
        onGoSignUp={() => navigateToAuth('signup')}
        onGoDashboard={navigateToDashboard}
        onOpenPage={navigateToPage}
        onOpenSection={openSection}
        onLanding={openLanding}
      />
    );
  }

  if (screen === 'auth' || !user) {
    return (
      <AuthScreen
        initialMode={authInitialMode}
        inviteCode={pendingInviteCode}
        onBackToLanding={openLanding}
        onSubmit={handleAuthSubmit}
        busy={authBusy}
        externalError={authError}
        onClearError={() => setAuthError('')}
      />
    );
  }

  return withProfile(
    <HomeScreen
      user={user}
      onOpenLanding={openLanding}
      onAbout={() => navigateToPage('sobre')}
      campaigns={campaigns}
      isLoadingCampaigns={isLoadingCampaigns}
      loadError={campaignsLoadError}
      onRetryLoad={async () => {
        await refreshCampaigns();
      }}
      onCreateCampaign={handleCreateCampaign}
      onJoinCampaign={handleJoinCampaign}
      onOpenCampaign={navigateToCampaign}
      onRenameCampaign={handleRenameCampaign}
      onChangeTheme={handleChangeTheme}
      onSaveSettings={handleSaveSettings}
      onImportCampaign={handleImportCampaign}
      onExportCampaign={handleExportCampaign}
      onRegenerateCode={handleRegenerateCode}
      onFetchMembers={handleFetchMembers}
      onSaveRecap={handleSaveRecap}
      onRemoveMember={handleRemoveMember}
      onDeleteCampaign={handleDeleteCampaign}
      onLeaveCampaign={handleLeaveCampaign}
      onLogout={handleLogout}
      actionBusy={actionBusy}
      feedbackError={feedbackError}
      feedbackNotice={feedbackNotice}
      onClearFeedback={() => {
        setFeedbackError('');
        setFeedbackNotice('');
      }}
    />,
    user,
  );
}

applyMotionPreference();
createRoot(document.getElementById('root')!).render(<App />);
