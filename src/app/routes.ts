/** endereços que o site conhece */
import { PAGE_PATHS } from '../content/siteConfig';

export type ScreenState =
  'loading' | 'landing' | 'auth' | 'dashboard' | 'campaign' | 'documents' | 'game' | 'page' | 'notfound';

const KNOWN_PATHS = new Set(['/', '/inicio', '/entrar', '/login', '/criar-conta', '/cronicas']);

/** `/cronicas/<id>` é a campanha; com `/documentos`, a página de documentos dela */
export const parseCampaignRoute = (path: string): { id: string; docs: boolean } | null => {
  const match = path.match(/^\/cronicas\/([0-9a-f-]{36})(\/documentos)?$/i);
  return match ? { id: match[1], docs: Boolean(match[2]) } : null;
};

export const campaignPath = (id: string, docs = false): string => `/cronicas/${id}${docs ? '/documentos' : ''}`;

export const isKnownPath = (path: string): boolean =>
  KNOWN_PATHS.has(path) || Boolean(PAGE_PATHS[path]) || Boolean(parseCampaignRoute(path));
