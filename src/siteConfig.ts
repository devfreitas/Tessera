/** Dados públicos desta instância, definidos no build (variáveis VITE_*). Vazio = o link/contato some das páginas. */
export const SITE = {
  repoUrl: (import.meta.env.VITE_REPO_URL as string | undefined)?.trim() || '',
  contactEmail: (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() || '',
  updated: 'dezembro de 2026',
};

export type PageId = 'demo' | 'sobre' | 'contribuir' | 'privacidade' | 'termos';
export const PAGE_PATHS: Record<string, PageId> = {
  '/demo': 'demo', '/sobre': 'sobre', '/contribuir': 'contribuir', '/privacidade': 'privacidade', '/termos': 'termos',
};
export const pagePath = (id: PageId): string => '/' + id;
