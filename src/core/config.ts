export const HUB_NAME = 'Play With Me';
export const HUB_TAGLINE = 'Instant tabletop games, zero friction.';

function resolveSiteUrl(): string {
  const envUrl = import.meta.env.VITE_SITE_URL;
  if (typeof envUrl === 'string' && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return '';
}

export const SITE_URL = resolveSiteUrl();

export function buildSiteUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return SITE_URL ? `${SITE_URL}${normalized}` : normalized;
}
