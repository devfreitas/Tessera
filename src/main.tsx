import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import boardMarkup from './board/board.html?raw';
import './index.css';
import './board/board.css';
import { AuthPayload, AuthScreen } from './components/AuthScreen';
import {
  CampaignItem,
  CampaignMemberItem,
  HomeScreen,
  HomeUser,
} from './components/HomeScreen';
import { LandingScreen } from './components/LandingScreen';
import { TesseraMark } from './components/TesseraLogo';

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

type ScreenState = 'loading' | 'landing' | 'auth' | 'dashboard' | 'game';

function App() {
  const [user, setUser] = useState<HomeUser | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [screen, setScreen] = useState<ScreenState>('loading');
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup'>('signin');
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(() => {
    const code = new URLSearchParams(location.search).get('sala');
    return code ? code.toUpperCase() : null;
  });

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

  const navigateToLanding = () => {
    setAuthError('');
    setScreen('landing');
    if (location.pathname !== '/' || location.search) {
      history.pushState({}, '', '/');
    }
  };

  const navigateToDashboard = () => {
    setScreen('dashboard');
    if (location.pathname !== '/cronicas') {
      history.pushState({}, '', '/cronicas');
    }
  };

  useEffect(() => {
    let alive = true;
    const path = location.pathname.toLowerCase();
    const inviteCode = new URLSearchParams(location.search).get('sala');

    api<{ user: HomeUser }>('/api/auth/me')
      .then(async (result) => {
        if (!alive) return;
        setUser(result.user);
        const list = await api<{ campaigns: CampaignItem[] }>('/api/campaigns');
        if (!alive) return;
        setCampaigns(list.campaigns);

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
        } else if (path === '/sobre') {
          setScreen('landing');
          return;
        } else if (path === '/' || path === '/entrar' || path === '/criar-conta') {
          history.replaceState({}, '', '/cronicas');
        }

        setScreen('dashboard');
      })
      .catch(() => {
        if (!alive) return;
        if (inviteCode) {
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

  const handleCreateCampaign = async (name: string) => {
    setActionBusy(true);
    setFeedbackError('');
    setFeedbackNotice('');
    try {
      const result = await api<{ campaign: CampaignItem }>('/api/campaigns', {
        method: 'POST',
        body: JSON.stringify({ name }),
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

  const handleFetchMembers = async (campaignId: string) => {
    const result = await api<{ members: CampaignMemberItem[] }>(
      `/api/campaigns/${encodeURIComponent(campaignId)}/members`
    );
    return result.members;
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
          onClick={() => {
            location.href = '/cronicas';
          }}
        >
          ← Crônicas
        </button>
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
        userName={user?.name}
        onGoSignIn={() => navigateToAuth('signin')}
        onGoSignUp={() => navigateToAuth('signup')}
        onGoDashboard={navigateToDashboard}
      />
    );
  }

  if (screen === 'auth' || !user) {
    return (
      <AuthScreen
        initialMode={authInitialMode}
        inviteCode={pendingInviteCode}
        onBackToLanding={navigateToLanding}
        onSubmit={handleAuthSubmit}
        busy={authBusy}
        externalError={authError}
        onClearError={() => setAuthError('')}
      />
    );
  }

  return (
    <HomeScreen
      user={user}
      onOpenLanding={() => {
        setScreen('landing');
        history.pushState({}, '', '/sobre');
      }}
      campaigns={campaigns}
      isLoadingCampaigns={isLoadingCampaigns}
      loadError={campaignsLoadError}
      onRetryLoad={async () => {
        await refreshCampaigns();
      }}
      onCreateCampaign={handleCreateCampaign}
      onJoinCampaign={handleJoinCampaign}
      onEnterCampaign={handleEnterCampaign}
      onRenameCampaign={handleRenameCampaign}
      onRegenerateCode={handleRegenerateCode}
      onFetchMembers={handleFetchMembers}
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
    />
  );
}

createRoot(document.getElementById('root')!).render(<App />);
