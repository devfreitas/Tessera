import React from 'react';
import { Check, ChevronRight, Copy, Play, Settings } from 'lucide';
import { Icon } from '../common/Icon';
import { CampaignScene } from './CampaignScene';
import { ThemeCrest, ThemeFrame } from './CardOrnament';
import { themeOf, themeStyle } from './themeStyle';
import { sinceLabel } from '../../utils/when';
import type { CampaignItem } from '../../app/types';

interface CampaignCardProps {
  campaign: CampaignItem;
  /** número da mesa na lista completa (não muda ao filtrar) */
  seat: number;
  copied: boolean;
  /** o Mestre está com a sessão aberta agora */
  live: boolean;
  onOpen: () => void;
  onEnter: () => void;
  onManage: (e: React.MouseEvent) => void;
  onCopy: (e: React.MouseEvent) => void;
}

/** Cartão de campanha: o cartão abre os detalhes e o botão principal leva direto à mesa. Partes de altura fixa mantêm o alinhamento. */
export const CampaignCard: React.FC<CampaignCardProps> = ({
  campaign,
  seat,
  copied,
  live,
  onOpen,
  onEnter,
  onManage,
  onCopy,
}) => {
  const theme = themeOf(campaign.theme);
  const isGM = campaign.role === 'GM';
  const date = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
  const facts = [
    { label: 'Participantes', value: String(campaign.memberCount || 1) },
    {
      label: 'Última sessão',
      value: campaign.lastSessionAt ? sinceLabel(campaign.lastSessionAt) : 'Nenhuma',
      full: campaign.lastSessionAt ? date(campaign.lastSessionAt) : undefined,
    },
    { label: 'Criada em', value: campaign.createdAt ? date(campaign.createdAt) : 'Sem data' },
  ];
  const enter = live ? 'Entrar na sessão' : isGM ? 'Iniciar Board' : 'Entrar no Board';
  return (
    <article className={`tc-card${live ? ' is-live' : ''}`} data-theme={theme.id} style={themeStyle(theme.id)}>
      <ThemeFrame theme={theme.id} />
      <div className="tc-card-crest">
        <ThemeCrest theme={theme.id} />
      </div>
      <div className="tc-card-photo">
        <CampaignScene theme={theme.id} />
        {live && (
          <p className="tc-card-live">
            <i />
            Sessão em andamento
          </p>
        )}
        <button
          type="button"
          className="tc-card-gear"
          onClick={onManage}
          title="Configurações e participantes"
          aria-label={`Configurações de ${campaign.name}`}
        >
          <Icon node={Settings} size="16" />
          <span>Configurações</span>
        </button>
      </div>
      <div className="tc-card-head">
        <span className="tc-seal">
          {campaign.avatar ? (
            <img src={campaign.avatar} alt="" />
          ) : (
            <>
              <small>Mesa</small>
              <b>{String(seat).padStart(2, '0')}</b>
            </>
          )}
        </span>
        <div>
          <h2>
            <button type="button" className="tc-card-title" onClick={onOpen} title={campaign.name}>
              {campaign.name}
            </button>
          </h2>
          <p className="tc-card-role">{isGM ? 'Você é o Mestre' : 'Você é jogador'}</p>
        </div>
        <span className="tc-card-go" aria-hidden="true">
          <Icon node={ChevronRight} size="20" />
        </span>
      </div>
      <dl className="tc-card-facts">
        {facts.map(({ label, value, full }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd title={full ?? value}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className={`tc-card-recap${campaign.recap ? '' : ' none'}`}>
        {campaign.recap ||
          (isGM ? 'Sem resumo. Abra a campanha para escrever um.' : 'O Mestre ainda não escreveu um resumo.')}
      </p>
      <div className="tc-card-foot">
        <button type="button" className="tc-card-play" onClick={onEnter}>
          <Icon node={Play} size="15" /> {enter}
        </button>
        <button
          type="button"
          className="tc-card-code"
          onClick={onCopy}
          title="Copiar código de convite"
          aria-label={`Copiar código de convite ${campaign.code}`}
        >
          <Icon node={copied ? Check : Copy} size="14" />
          {copied ? <span role="status">Copiado</span> : <code>{campaign.code}</code>}
        </button>
      </div>
    </article>
  );
};
