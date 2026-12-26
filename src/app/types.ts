/** formatos que o site recebe da API */
import type { CampaignSettings } from '../shared/settings';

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
