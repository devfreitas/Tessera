import React from 'react';
import { ArrowRight, Check, Settings } from 'lucide';
import { Icon } from './Icon';
import { CampaignScene } from './CampaignScene';
import { ThemeCrest, ThemeFrame } from './CardOrnament';
import { themeOf, themeStyle } from './themeStyle';
import type { CampaignItem } from './HomeScreen';

interface CampaignCardProps {
  campaign: CampaignItem;
  /** número da mesa na lista completa (não muda ao filtrar) */
  seat: number;
  copied: boolean;
  onOpen: () => void;
  onManage: (e: React.MouseEvent) => void;
  onCopy: (e: React.MouseEvent) => void;
}

/** Cartão de campanha: todas as partes têm altura fixa para as colunas e linhas ficarem alinhadas. */
export const CampaignCard: React.FC<CampaignCardProps> = ({ campaign, seat, copied, onOpen, onManage, onCopy }) => {
  const theme = themeOf(campaign.theme);
  const participants = campaign.memberCount || 1;
  const date = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');
  const facts = [
    ['Tema', theme.label],
    ['Participantes', String(participants)],
    ['Última sessão', date(campaign.lastSessionAt) || 'Ainda não jogada'],
    ['Criada em', date(campaign.createdAt) || 'Sem data'],
  ];
  return (
    <article className="tc-card" data-theme={theme.id} style={themeStyle(theme.id)}>
      <ThemeFrame theme={theme.id} />
      <div className="tc-card-crest"><ThemeCrest theme={theme.id} /></div>
      <div className="tc-card-photo">
        <CampaignScene theme={theme.id} />
        <button type="button" className="tc-card-gear" onClick={onManage} title="Configurações e participantes" aria-label={`Gerenciar ${campaign.name}`}>
          <Icon node={Settings} size="16" />
        </button>
      </div>
      <div className="tc-card-head">
        <span className="tc-seal">
          {campaign.avatar ? <img src={campaign.avatar} alt="" /> : <><small>Mesa</small><b>{String(seat).padStart(2, '0')}</b></>}
        </span>
        <div>
          <h2><button type="button" className="tc-card-title" onClick={onOpen} title={campaign.name}>{campaign.name}</button></h2>
          <p className="tc-card-role">{campaign.role === 'GM' ? 'Você é o Mestre' : 'Você é jogador'}</p>
        </div>
      </div>
      <dl className="tc-card-facts">
        {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd title={value}>{value}</dd></div>)}
      </dl>
      <p className={`tc-card-recap${campaign.recap ? '' : ' none'}`}>{campaign.recap || 'Sem resumo'}</p>
      <div className="tc-card-foot">
        <button type="button" className="tc-card-code" onClick={onCopy} title="Copiar código de convite">
          <code>{campaign.code}</code>
          <span>{copied ? <><Icon node={Check} size="12" /> copiado</> : 'copiar'}</span>
        </button>
        <span className="tc-card-open" aria-hidden="true">Abrir <Icon node={ArrowRight} size="15" /></span>
      </div>
    </article>
  );
};
