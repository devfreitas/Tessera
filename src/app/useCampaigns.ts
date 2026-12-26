/** lista de campanhas do usuário e todas as ações sobre elas (criar, entrar, configurar, excluir...) */
import { useCallback, useState } from 'react';
import type { CampaignSettings } from '../shared/settings';
import { api } from './api';
import type { CampaignItem, CampaignMemberItem } from './types';

const url = (campaignId: string, tail = '') => `/api/campaigns/${encodeURIComponent(campaignId)}${tail}`;
const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export function useCampaigns() {
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState(false);
  const [campaignsLoadError, setCampaignsLoadError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackNotice, setFeedbackNotice] = useState('');

  const clearFeedback = () => {
    setFeedbackError('');
    setFeedbackNotice('');
  };
  const update = (id: string, patch: (c: CampaignItem) => Partial<CampaignItem>) =>
    setCampaigns((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch(c) } : c)));
  const drop = (id: string) => setCampaigns((prev) => prev.filter((c) => c.id !== id));

  const refreshCampaigns = useCallback(async () => {
    setIsLoadingCampaigns(true);
    setCampaignsLoadError('');
    try {
      const result = await api<{ campaigns: CampaignItem[] }>('/api/campaigns');
      setCampaigns(result.campaigns);
      return result.campaigns;
    } catch (e) {
      setCampaignsLoadError(message(e, 'Erro ao buscar campanhas.'));
      return null;
    } finally {
      setIsLoadingCampaigns(false);
    }
  }, []);

  const createCampaign = async (name: string, theme: string, map?: { cols: number; rows: number }) => {
    setActionBusy(true);
    clearFeedback();
    try {
      const result = await api<{ campaign: CampaignItem }>('/api/campaigns', {
        method: 'POST',
        body: JSON.stringify({ name, theme, ...(map ? { settings: { tools: {}, map } } : {}) }),
      });
      setCampaigns((prev) => [result.campaign, ...prev]);
      setFeedbackNotice(`Campanha “${result.campaign.name}” criada. Código de acesso: ${result.campaign.code}`);
    } catch (e) {
      setFeedbackError(message(e, 'Não foi possível criar a campanha.'));
      throw e;
    } finally {
      setActionBusy(false);
    }
  };

  const joinCampaign = async (code: string) => {
    setActionBusy(true);
    clearFeedback();
    try {
      const result = await api<{ campaign: CampaignItem }>('/api/campaigns/join', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      await refreshCampaigns();
      setFeedbackNotice(`Você ingressou na campanha “${result.campaign.name}”.`);
    } catch (e) {
      setFeedbackError(message(e, 'Não foi possível entrar na campanha.'));
      throw e;
    } finally {
      setActionBusy(false);
    }
  };

  const importCampaign = async (file: File) => {
    setActionBusy(true);
    clearFeedback();
    try {
      if (file.size > 24 * 1024 * 1024) throw new Error('Arquivo grande demais (máximo 24 MB).');
      let parsed: unknown;
      try {
        parsed = JSON.parse(await file.text());
      } catch {
        throw new Error('Este arquivo não é uma campanha do Tessera.');
      }
      const result = await api<{ campaign: CampaignItem }>('/api/campaigns/import', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      setCampaigns((prev) => [result.campaign, ...prev]);
      setFeedbackNotice(`Campanha “${result.campaign.name}” importada. Código de acesso: ${result.campaign.code}`);
    } catch (e) {
      setFeedbackError(message(e, 'Não foi possível importar a campanha.'));
    } finally {
      setActionBusy(false);
    }
  };

  const exportCampaign = async (campaign: CampaignItem) => {
    const data = await api<unknown>(url(campaign.id, '/export'));
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug =
      campaign.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase() || 'campanha';
    a.href = href;
    a.download = `${slug}.tessera.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  };

  const patchCampaign = <T>(id: string, body: object) =>
    api<T>(url(id), { method: 'PATCH', body: JSON.stringify(body) });

  const renameCampaign = async (id: string, name: string) => {
    const result = await patchCampaign<{ campaign: { name: string } }>(id, { name });
    update(id, () => ({ name: result.campaign.name }));
  };

  const changeTheme = async (id: string, theme: string) => {
    await patchCampaign(id, { theme });
    update(id, () => ({ theme }));
  };

  const saveSettings = async (id: string, settings: CampaignSettings, applyMap = false) => {
    await patchCampaign(id, { settings, applyMap });
    update(id, () => ({ settings }));
  };

  const saveRecap = async (id: string, recap: string) => {
    const r = await patchCampaign<{ campaign: { recap: string; recapAt: string | null } }>(id, { recap });
    update(id, () => ({ recap: r.campaign.recap, recapAt: r.campaign.recapAt }));
  };

  const saveAvatar = async (id: string, avatar: string | null) => {
    const r = await api<{ avatar: string | null }>(url(id, '/avatar'), {
      method: 'PUT',
      body: JSON.stringify({ avatar }),
    });
    update(id, () => ({ avatar: r.avatar }));
  };

  const regenerateCode = async (id: string) => {
    const result = await api<{ code: string }>(url(id, '/regenerate-code'), { method: 'POST' });
    update(id, () => ({ code: result.code }));
    return result.code;
  };

  // estáveis entre renderizações: as telas as usam dentro de efeitos
  const fetchMembers = useCallback(
    async (id: string) => (await api<{ members: CampaignMemberItem[] }>(url(id, '/members'))).members,
    [],
  );
  const fetchStatus = useCallback((id: string) => api<{ live: boolean; online: string[] }>(url(id, '/status')), []);
  const fetchLive = useCallback(async () => (await api<{ live: string[] }>('/api/campaigns/live')).live, []);

  const removeMember = async (id: string, memberUserId: string) => {
    await api(url(id, `/members/${encodeURIComponent(memberUserId)}`), { method: 'DELETE' });
    update(id, (c) => ({ memberCount: Math.max(1, (c.memberCount || 1) - 1) }));
  };

  const deleteCampaign = async (id: string) => {
    await api(url(id), { method: 'DELETE' });
    drop(id);
    setFeedbackNotice('Campanha excluída permanentemente.');
  };

  const leaveCampaign = async (id: string) => {
    await api(url(id, '/leave'), { method: 'DELETE' });
    drop(id);
    setFeedbackNotice('Você saiu da campanha.');
  };

  return {
    campaigns,
    setCampaigns,
    isLoadingCampaigns,
    campaignsLoadError,
    actionBusy,
    feedbackError,
    feedbackNotice,
    setFeedbackError,
    clearFeedback,
    refreshCampaigns,
    createCampaign,
    joinCampaign,
    importCampaign,
    exportCampaign,
    renameCampaign,
    changeTheme,
    saveSettings,
    saveRecap,
    saveAvatar,
    regenerateCode,
    fetchMembers,
    fetchStatus,
    fetchLive,
    removeMember,
    deleteCampaign,
    leaveCampaign,
  };
}
