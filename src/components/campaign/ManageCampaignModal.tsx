/** janela "Gerenciar campanha": nome, resumo, tema, mapa, ferramentas, convite, participantes, backup e exclusão */
import React, { FormEvent, useEffect, useState } from 'react';
import { Check } from 'lucide';
import type { CampaignItem, CampaignMemberItem } from '../../app/types';
import { MAP_PRESETS } from '../../shared/constants';
import { type CampaignSettings, TOOL_INFO, type ToolKey, normalizeSettings } from '../../shared/settings';
import { THEMES, DEFAULT_THEME } from '../../shared/themes';
import { Icon } from '../common/Icon';
import { ThemePicker } from './ThemePicker';

export interface ManageCampaignActions {
  onRenameCampaign: (campaignId: string, name: string) => Promise<void>;
  onSaveRecap: (campaignId: string, recap: string) => Promise<void>;
  onChangeTheme: (campaignId: string, theme: string) => Promise<void>;
  onSaveSettings: (campaignId: string, settings: CampaignSettings, applyMap?: boolean) => Promise<void>;
  onRegenerateCode: (campaignId: string) => Promise<string>;
  onFetchMembers: (campaignId: string) => Promise<CampaignMemberItem[]>;
  onRemoveMember: (campaignId: string, memberUserId: string) => Promise<void>;
  onDeleteCampaign: (campaignId: string) => Promise<void>;
  onLeaveCampaign: (campaignId: string) => Promise<void>;
  onExportCampaign: (campaign: CampaignItem) => Promise<void>;
}

interface Props extends ManageCampaignActions {
  campaign: CampaignItem;
  userId: string;
  copiedCode: string | null;
  onCopy: (e: React.MouseEvent, code: string) => void;
  onClose: () => void;
}

const mapOf = (v: string) => {
  const [c, r] = v.split('x').map(Number);
  return c === 21 && r === 12 ? undefined : { cols: c, rows: r };
};

export const ManageCampaignModal: React.FC<Props> = ({
  campaign,
  userId,
  copiedCode,
  onCopy,
  onClose,
  onRenameCampaign,
  onSaveRecap,
  onChangeTheme,
  onSaveSettings,
  onRegenerateCode,
  onFetchMembers,
  onRemoveMember,
  onDeleteCampaign,
  onLeaveCampaign,
  onExportCampaign,
}) => {
  const [editName, setEditName] = useState(campaign.name);
  const [editTheme, setEditTheme] = useState<string>(campaign.theme || DEFAULT_THEME);
  const [editTools, setEditTools] = useState<Partial<Record<ToolKey, boolean>>>({
    ...(campaign.settings?.tools ?? {}),
  });
  const [editMap, setEditMap] = useState<string>(
    campaign.settings?.map ? `${campaign.settings.map.cols}x${campaign.settings.map.rows}` : '21x12',
  );
  const [recapDraft, setRecapDraft] = useState(campaign.recap || '');
  const [members, setMembers] = useState<CampaignMemberItem[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [confirmMap, setConfirmMap] = useState(false);
  const [confirmDanger, setConfirmDanger] = useState(false);
  const [manageBusy, setManageBusy] = useState(false);
  const [manageError, setManageError] = useState('');
  const [manageNotice, setManageNotice] = useState('');

  useEffect(() => {
    let alive = true;
    onFetchMembers(campaign.id)
      .then((list) => {
        if (alive) setMembers(list);
      })
      .catch((err) => {
        if (alive) setManageError(err instanceof Error ? err.message : 'Não foi possível carregar os membros.');
      })
      .finally(() => {
        if (alive) setLoadingMembers(false);
      });
    return () => {
      alive = false;
    };
  }, [campaign.id, onFetchMembers]);

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (editName.trim().length < 2) return;
    setManageBusy(true);
    setManageError('');
    setManageNotice('');
    try {
      await onRenameCampaign(campaign.id, editName.trim());
      setManageNotice('Nome da campanha atualizado.');
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao renomear.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleRecapSubmit = async () => {
    setManageBusy(true);
    setManageError('');
    setManageNotice('');
    try {
      await onSaveRecap(campaign.id, recapDraft);
      setManageNotice('Resumo da última sessão salvo.');
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Não foi possível salvar o resumo.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleToolsSubmit = async () => {
    setManageBusy(true);
    setManageError('');
    setManageNotice('');
    try {
      await onSaveSettings(campaign.id, normalizeSettings({ tools: editTools, map: campaign.settings?.map }));
      setManageNotice('Ferramentas da mesa atualizadas. Quem estiver na mesa vê a mudança na hora.');
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao salvar as ferramentas.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleMapSubmit = async () => {
    setManageBusy(true);
    setManageError('');
    setManageNotice('');
    setConfirmMap(false);
    try {
      await onSaveSettings(
        campaign.id,
        normalizeSettings({ tools: campaign.settings?.tools, map: mapOf(editMap) }),
        true,
      );
      setManageNotice('Tamanho do mapa aplicado a todos os cenários.');
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Não foi possível mudar o tamanho do mapa.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleThemeSubmit = async () => {
    setManageBusy(true);
    setManageError('');
    setManageNotice('');
    try {
      await onChangeTheme(campaign.id, editTheme);
      const label = THEMES.find((t) => t.id === editTheme)?.label ?? editTheme;
      setManageNotice(`Tema “${label}” aplicado. Quem estiver na mesa vê a mudança na hora.`);
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao trocar o tema.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleRegenerateInvite = async () => {
    setManageBusy(true);
    setManageError('');
    setManageNotice('');
    try {
      const newCode = await onRegenerateCode(campaign.id);
      setManageNotice(`Novo selo de convite: ${newCode}`);
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao gerar código.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleKickMember = async (member: CampaignMemberItem) => {
    setManageBusy(true);
    setManageError('');
    setManageNotice('');
    try {
      await onRemoveMember(campaign.id, member.id);
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      setManageNotice(`${member.name} foi desligado(a) desta crônica.`);
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao remover membro.');
    } finally {
      setManageBusy(false);
    }
  };

  const handleDangerAction = async () => {
    setManageBusy(true);
    setManageError('');
    try {
      if (campaign.role === 'GM') {
        await onDeleteCampaign(campaign.id);
      } else {
        await onLeaveCampaign(campaign.id);
      }
      onClose();
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Erro ao concluir operação.');
      setManageBusy(false);
    }
  };

  return (
    <div className="tp-modal-back" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="manage-campaign-title"
        onClick={(e) => e.stopPropagation()}
        className="tp-modal wide"
      >
        <div className="hd">
          <div>
            <span className={`tp-badge ${campaign.role === 'GM' ? 'gm' : ''}`}>
              {campaign.role === 'GM' ? 'Mestre' : 'Jogador'}
            </span>
            <h2 id="manage-campaign-title">{campaign.name}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar">
            ×
          </button>
        </div>

        <div className="tp-modal-body tp-campaign-settings">
          {(manageError || manageNotice) && (
            <div className={`tp-banner ${manageError ? 'err' : 'ok'} tp-settings-notice`}>
              <span>{manageError || manageNotice}</span>
            </div>
          )}

          {campaign.role === 'GM' && (
            <>
              <div className="tp-settings-profile">
                <section className="tp-settings-section">
                  <h3 className="tp-settings-title">Nome da campanha</h3>
                  <form onSubmit={handleRenameSubmit} className="tp-field tp-settings-field">
                    <label className="tp-settings-label" htmlFor="campaign-settings-name">
                      Nome
                    </label>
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
                        disabled={manageBusy || editName.trim().length < 2 || editName.trim() === campaign.name}
                      >
                        Salvar
                      </button>
                    </div>
                  </form>
                </section>

                <section className="tp-settings-section">
                  <h3 className="tp-settings-title">Resumo da última sessão</h3>
                  <textarea
                    className="tp-recap-in"
                    rows={4}
                    maxLength={1000}
                    value={recapDraft}
                    disabled={manageBusy}
                    onChange={(e) => setRecapDraft(e.target.value)}
                    placeholder="Recapitulando: o que aconteceu, onde o grupo parou, o que está em jogo…"
                  />
                  <div className="tp-inline tp-settings-recap-actions">
                    <small className="tp-hint">{recapDraft.length}/1000</small>
                    <button
                      type="button"
                      className="tp-btn primary sm"
                      onClick={() => void handleRecapSubmit()}
                      disabled={manageBusy || recapDraft === (campaign.recap || '')}
                    >
                      Salvar resumo
                    </button>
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
                    disabled={manageBusy || editTheme === (campaign.theme || DEFAULT_THEME)}
                  >
                    Aplicar tema
                  </button>
                </div>
              </section>

              <section className="tp-settings-section">
                <h3 className="tp-settings-title">Tamanho do mapa</h3>
                <label className="tp-field tp-settings-field">
                  <span className="tp-settings-label">Vale para todos os cenários</span>
                  <select
                    value={editMap}
                    onChange={(e) => {
                      setEditMap(e.target.value);
                      setConfirmMap(false);
                    }}
                    disabled={manageBusy}
                    className="tp-input"
                  >
                    {MAP_PRESETS.map((m) => (
                      <option key={m.key} value={`${m.cols}x${m.rows}`}>
                        {m.label} ({m.cols} × {m.rows})
                      </option>
                    ))}
                    {!MAP_PRESETS.some((m) => `${m.cols}x${m.rows}` === editMap) && (
                      <option value={editMap}>Personalizado ({editMap.replace('x', ' × ')})</option>
                    )}
                  </select>
                </label>
                {confirmMap && (
                  <p className="tp-hint" role="alert">
                    Ao reduzir o mapa, a névoa, as áreas e os portais que ficarem fora são descartados, e os personagens
                    são puxados para dentro.
                  </p>
                )}
                <div className="tp-inline tp-settings-action">
                  {!confirmMap ? (
                    <button
                      type="button"
                      className="tp-btn primary sm"
                      onClick={() => setConfirmMap(true)}
                      disabled={manageBusy}
                    >
                      Aplicar tamanho
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="tp-btn primary sm"
                        onClick={() => void handleMapSubmit()}
                        disabled={manageBusy}
                      >
                        Confirmar tamanho
                      </button>
                      <button
                        type="button"
                        className="tp-btn ghost sm"
                        onClick={() => setConfirmMap(false)}
                        disabled={manageBusy}
                      >
                        Cancelar
                      </button>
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
                        <input
                          type="checkbox"
                          checked={on}
                          disabled={manageBusy}
                          onChange={(e) => setEditTools((p) => ({ ...p, [t.key]: e.target.checked }))}
                        />
                        <span className="tx">
                          <b>{t.label}</b>
                          <small>{on ? t.desc : 'Desativada nesta campanha'}</small>
                        </span>
                        <span className="sw" aria-hidden="true" />
                      </label>
                    );
                  })}
                </div>
                <div className="tp-inline tp-settings-action">
                  <button
                    type="button"
                    className="tp-btn primary sm"
                    onClick={handleToolsSubmit}
                    disabled={
                      manageBusy ||
                      JSON.stringify(normalizeSettings({ tools: editTools, map: campaign.settings?.map })) ===
                        JSON.stringify(normalizeSettings(campaign.settings))
                    }
                  >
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
                <p className="v">{campaign.code}</p>
              </div>
              <div className="tp-inline">
                <button type="button" className="tp-btn ghost sm" onClick={(e) => onCopy(e, campaign.code)}>
                  {copiedCode === campaign.code ? (
                    <>
                      Copiado <Icon node={Check} />
                    </>
                  ) : (
                    'Copiar'
                  )}
                </button>
                {campaign.role === 'GM' && (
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
              <div className="tp-members">
                <div className="tp-skel row" />
                <div className="tp-skel row" />
              </div>
            ) : (
              <ul className="tp-members">
                {members.map((member) => (
                  <li key={member.id}>
                    <span className="tp-avatar sm">
                      {member.avatar ? (
                        <img
                          src={member.avatar}
                          alt=""
                          style={{ width: '100%', height: '100%', borderRadius: 'inherit', objectFit: 'cover' }}
                        />
                      ) : (
                        member.name.slice(0, 2).toUpperCase()
                      )}
                    </span>
                    <span className="nm">
                      {member.name}
                      {member.id === userId ? ' (você)' : ''}
                    </span>
                    <span className={`tp-badge ${member.role === 'GM' ? 'gm' : ''}`}>
                      {member.role === 'GM' ? 'Mestre' : 'Jogador'}
                    </span>
                    {campaign.role === 'GM' && member.id !== userId && (
                      <button
                        type="button"
                        className="tp-danger-link"
                        onClick={() => handleKickMember(member)}
                        disabled={manageBusy}
                      >
                        Remover
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {campaign.role === 'GM' && (
            <section className="tp-settings-section">
              <h3 className="tp-settings-title">Backup</h3>
              <p className="tp-hint">
                Baixe cenários, peões, documentos e fichas em um arquivo. Para criar uma cópia, use “Importar campanha”
                na tela inicial. Jogadores e mensagens do chat não vão no arquivo.
              </p>
              <button
                type="button"
                className="tp-btn ghost"
                disabled={manageBusy}
                onClick={async () => {
                  setManageError('');
                  try {
                    await onExportCampaign(campaign);
                  } catch (e) {
                    setManageError(e instanceof Error ? e.message : 'Não foi possível exportar.');
                  }
                }}
              >
                Exportar campanha
              </button>
            </section>
          )}

          <section className="tp-settings-section tp-settings-wide tp-danger-zone">
            {!confirmDanger ? (
              <button type="button" className="tp-danger-link" onClick={() => setConfirmDanger(true)}>
                {campaign.role === 'GM' ? 'Excluir campanha…' : 'Sair desta campanha…'}
              </button>
            ) : (
              <div className="box">
                <p>
                  {campaign.role === 'GM'
                    ? 'Isso apaga a campanha e remove todos os participantes. Não dá para desfazer.'
                    : 'Você perde o acesso a esta mesa até receber um novo código de convite.'}
                </p>
                <div className="tp-inline">
                  <button type="button" className="tp-btn danger sm" onClick={handleDangerAction} disabled={manageBusy}>
                    {manageBusy ? 'Processando…' : campaign.role === 'GM' ? 'Confirmar exclusão' : 'Confirmar saída'}
                  </button>
                  <button
                    type="button"
                    className="tp-btn ghost sm"
                    onClick={() => setConfirmDanger(false)}
                    disabled={manageBusy}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
