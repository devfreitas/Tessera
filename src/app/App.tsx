/**
 * Casca do site: quem está logado, em qual tela está e como se vai de uma para outra.
 * As ações sobre campanhas ficam em useCampaigns; o desenho de cada tela, em src/screens.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PAGE_PATHS, type PageId, pagePath } from '../content/siteConfig';
import { TesseraMark } from '../components/common/TesseraLogo';
import { ProfileContext } from '../components/common/profileContext';
import { ProfileDialog, type ProfileInput } from '../components/common/ProfileDialog';
import type { SectionId } from '../components/site/SiteChrome';
import { AuthScreen, type AuthPayload } from '../screens/AuthScreen';
import { CampaignDetailScreen } from '../screens/CampaignDetailScreen';
import { DocumentsScreen } from '../screens/DocumentsScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { LandingScreen } from '../screens/LandingScreen';
import { NotFoundScreen } from '../screens/NotFoundScreen';
import { PublicPage } from '../screens/PublicPages';
import { api } from './api';
import { GameScreen } from './GameScreen';
import { campaignPath, isKnownPath, parseCampaignRoute, type ScreenState } from './routes';
import { viewTransition } from './transition';
import type { CampaignItem, HomeUser } from './types';
import { useCampaigns } from './useCampaigns';

export function App() {
  const [user, setUser] = useState<HomeUser | null>(null);
  const campaignsApi = useCampaigns();
  const { campaigns, setCampaigns, setFeedbackError, clearFeedback, refreshCampaigns } = campaignsApi;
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

  // ---------- navegação ----------

  const navigateToAuth = (mode: 'signin' | 'signup') => {
    setAuthError('');
    setAuthInitialMode(mode);
    setScreen('auth');
    const path = mode === 'signup' ? '/criar-conta' : '/entrar';
    if (location.pathname !== path) history.pushState({}, '', path);
  };

  const openLanding = () => {
    setAuthError('');
    setScreen('landing');
    const target = user ? '/inicio' : '/';
    if (location.pathname !== target || location.search) history.pushState({}, '', target);
    window.scrollTo({ top: 0 });
  };

  const navigateToPage = (id: PageId) => {
    viewTransition(() => {
      setPage(id);
      setScreenRaw('page');
      window.scrollTo({ top: 0 });
    });
    if (location.pathname !== pagePath(id)) history.pushState({}, '', pagePath(id));
  };

  const openSection = (id: SectionId) => {
    openLanding();
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  };

  const navigateToDashboard = () => {
    setScreen('dashboard');
    if (location.pathname !== '/cronicas') history.pushState({}, '', '/cronicas');
    if (campaigns.length === 0 && !campaignsApi.isLoadingCampaigns) void refreshCampaigns();
  };

  const navigateToCampaign = (campaign: CampaignItem) => {
    setActiveCampaignId(campaign.id);
    setScreen('campaign');
    const target = campaignPath(campaign.id);
    if (location.pathname !== target) history.pushState({}, '', target);
    window.scrollTo({ top: 0 });
  };

  const openDocuments = (campaign: CampaignItem) => {
    setActiveCampaignId(campaign.id);
    setScreen('documents');
    history.pushState({}, '', campaignPath(campaign.id, true));
    window.scrollTo({ top: 0 });
  };

  const enterBoard = (campaign: CampaignItem) => {
    history.pushState({}, '', `/?sala=${encodeURIComponent(campaign.code)}`);
    setScreen('game');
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
          setScreen(campaignRoute.docs ? 'documents' : 'campaign');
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
        setScreen((prev) =>
          prev === 'page' || prev === 'notfound' ? (userRef.current ? 'dashboard' : 'landing') : prev,
        );
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // ---------- primeira carga: decide a tela pelo endereço e pela sessão ----------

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
        if (PAGE_PATHS[path]) {
          setPage(PAGE_PATHS[path]);
          setScreen('page');
          return;
        }
        const list = await api<{ campaigns: CampaignItem[] }>('/api/campaigns');
        if (!alive) return;
        setCampaigns(list.campaigns);

        const campaignRoute = parseCampaignRoute(path);
        if (campaignRoute) {
          const found = list.campaigns.find((campaign) => campaign.id === campaignRoute.id);
          if (found) {
            setActiveCampaignId(found.id);
            setScreen(campaignRoute.docs ? 'documents' : 'campaign');
            return;
          }
          setFeedbackError('Você não participa desta campanha ou ela não existe.');
          history.replaceState({}, '', '/cronicas');
          setScreen('dashboard');
          return;
        }

        if (inviteCode) {
          const found = list.campaigns.find((c) => c.code.toUpperCase() === inviteCode.toUpperCase());
          if (found) {
            setPendingInviteCode(null);
            setScreen('game');
            return;
          }
          setFeedbackError(
            `Você ainda não participa da sala ${inviteCode.toUpperCase()}. Clique em “Ingressar por Selo” para entrar.`,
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
        } else if (inviteCode || path === '/entrar' || path === '/login') {
          setAuthInitialMode('signin');
          setScreen('auth');
        } else if (path === '/criar-conta') {
          setAuthInitialMode('signup');
          setScreen('auth');
        } else {
          setScreen('landing');
        }
      });

    return () => {
      alive = false;
    };
  }, []);

  // ---------- conta ----------

  const submitAuth = async (payload: AuthPayload) => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const endpoint = payload.mode === 'signup' ? '/api/auth/signup' : '/api/auth/signin';
      const body =
        payload.mode === 'signup'
          ? { name: payload.name, email: payload.email, password: payload.password }
          : { email: payload.email, password: payload.password };

      const result = await api<{ user: HomeUser }>(endpoint, { method: 'POST', body: JSON.stringify(body) });
      setUser(result.user);
      const list = await refreshCampaigns();

      if (pendingCampaignPath && list) {
        const route = parseCampaignRoute(pendingCampaignPath);
        const requested = route ? list.find((campaign) => campaign.id === route.id) : null;
        if (route && requested) {
          setActiveCampaignId(requested.id);
          setPendingCampaignPath(null);
          history.replaceState({}, '', campaignPath(requested.id, route.docs));
          setScreen(route.docs ? 'documents' : 'campaign');
          return;
        }
        setPendingCampaignPath(null);
      }

      if (pendingInviteCode && list) {
        const found = list.find((c) => c.code.toUpperCase() === pendingInviteCode.toUpperCase());
        if (found) {
          setPendingInviteCode(null);
          history.replaceState({}, '', `/?sala=${encodeURIComponent(found.code)}`);
          setScreen('game');
          return;
        }
        setFeedbackError(`Informe o selo ${pendingInviteCode} em “Ingressar por Selo” para entrar nesta mesa.`);
        setPendingInviteCode(null);
      }

      navigateToDashboard();
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Erro inesperado ao autenticar.');
    } finally {
      setAuthBusy(false);
    }
  };

  const logout = async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setCampaigns([]);
      clearFeedback();
      setAuthError('');
      setScreen('landing');
      history.replaceState({}, '', '/');
    }
  };

  const saveProfile = async (input: ProfileInput) => {
    const result = await api<{ user: HomeUser }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    setUser(result.user);
  };

  /** telas logadas: o menu da conta abre o perfil por cima delas */
  const withProfile = (screenNode: React.ReactNode, current: HomeUser) => (
    <ProfileContext.Provider value={openProfile}>
      {screenNode}
      {profileOpen && <ProfileDialog user={current} onSave={saveProfile} onClose={() => setProfileOpen(false)} />}
    </ProfileContext.Provider>
  );

  // ---------- telas ----------

  if (screen === 'loading') {
    return (
      <div className="tessera-portal min-h-screen ts-grimoire-bg flex flex-col items-center justify-center gap-4">
        <TesseraMark className="w-10 h-10 animate-pulse" />
        <p className="text-xs uppercase tracking-[0.24em] text-[#B5AB9B]">Preparando TESSERA…</p>
      </div>
    );
  }

  if (screen === 'game') {
    return (
      <GameScreen
        userName={user?.name}
        onLoadError={(message) => {
          setFeedbackError(message);
          navigateToDashboard();
        }}
      />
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

  // usadas na janela de configurações, aberta pela lista e de dentro da campanha
  const manageActions = {
    onRenameCampaign: campaignsApi.renameCampaign,
    onChangeTheme: campaignsApi.changeTheme,
    onSaveSettings: campaignsApi.saveSettings,
    onExportCampaign: campaignsApi.exportCampaign,
    onRegenerateCode: campaignsApi.regenerateCode,
    onFetchMembers: campaignsApi.fetchMembers,
    onSaveRecap: campaignsApi.saveRecap,
    onRemoveMember: campaignsApi.removeMember,
    onDeleteCampaign: campaignsApi.deleteCampaign,
    onLeaveCampaign: campaignsApi.leaveCampaign,
  };
  const activeCampaign = campaigns.find((campaign) => campaign.id === activeCampaignId) || null;

  if (screen === 'documents' && activeCampaign && user) {
    return withProfile(
      <DocumentsScreen
        campaign={activeCampaign}
        user={user}
        onBack={() => navigateToCampaign(activeCampaign)}
        onCampaigns={navigateToDashboard}
        onEnterBoard={() => enterBoard(activeCampaign)}
        onAbout={() => navigateToPage('sobre')}
        onLogout={logout}
      />,
      user,
    );
  }

  if (screen === 'campaign' && activeCampaign && user) {
    return withProfile(
      <CampaignDetailScreen
        campaign={activeCampaign}
        user={user}
        onBack={navigateToDashboard}
        onAbout={() => navigateToPage('sobre')}
        onLogout={logout}
        onEnterBoard={() => enterBoard(activeCampaign)}
        onOpenDocuments={() => openDocuments(activeCampaign)}
        onFetchMembers={campaignsApi.fetchMembers}
        onFetchStatus={campaignsApi.fetchStatus}
        onSaveRecap={campaignsApi.saveRecap}
        onSaveAvatar={campaignsApi.saveAvatar}
        manage={manageActions}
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
        onSubmit={submitAuth}
        busy={authBusy}
        externalError={authError}
        onClearError={() => setAuthError('')}
      />
    );
  }

  return withProfile(
    <HomeScreen
      user={user}
      onEnterBoard={enterBoard}
      onFetchLive={campaignsApi.fetchLive}
      onOpenLanding={openLanding}
      onAbout={() => navigateToPage('sobre')}
      campaigns={campaigns}
      isLoadingCampaigns={campaignsApi.isLoadingCampaigns}
      loadError={campaignsApi.campaignsLoadError}
      onRetryLoad={async () => {
        await refreshCampaigns();
      }}
      onCreateCampaign={campaignsApi.createCampaign}
      onJoinCampaign={campaignsApi.joinCampaign}
      onOpenCampaign={navigateToCampaign}
      onImportCampaign={campaignsApi.importCampaign}
      {...manageActions}
      onLogout={logout}
      actionBusy={campaignsApi.actionBusy}
      feedbackError={campaignsApi.feedbackError}
      feedbackNotice={campaignsApi.feedbackNotice}
      onClearFeedback={clearFeedback}
    />,
    user,
  );
}
