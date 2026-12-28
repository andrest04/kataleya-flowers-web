export type Consent = 'accepted' | 'rejected';
export type AnalyticsMode = 'live' | 'preview' | 'off';

export const CONSENT_STORAGE_KEY = 'kataleya-analytics-consent';

const BLOCKED_PATH = /^\/libro-de-reclamaciones(?:\/|$)/;

export function analyticsMode(env: {
  VERCEL_ENV?: string;
  ANALYTICS_CONSENT_PREVIEW?: string;
}): AnalyticsMode {
  if (env.VERCEL_ENV === 'production') return 'live';
  return env.ANALYTICS_CONSENT_PREVIEW === '1' ? 'preview' : 'off';
}

export function parseConsent(value: string | null): Consent | null {
  return value === 'accepted' || value === 'rejected' ? value : null;
}

export function isAnalyticsBlockedPath(pathname: string): boolean {
  return BLOCKED_PATH.test(pathname);
}

export function isAnalyticsDisabled(consent: Consent | null, pathname: string): boolean {
  return consent !== 'accepted' || isAnalyticsBlockedPath(pathname);
}

export function analyticsState({
  consent,
  mode,
  pathname,
}: {
  consent: Consent | null | undefined;
  mode: AnalyticsMode;
  pathname: string;
}): { showNotice: boolean; loadAnalytics: boolean } {
  const isAllowedHere = mode !== 'off' && !isAnalyticsBlockedPath(pathname);
  return {
    showNotice: isAllowedHere && consent === null,
    loadAnalytics: isAllowedHere && mode === 'live' && consent === 'accepted',
  };
}

export function installGaDisableFlag(target: object, gaId: string, isDisabled: () => boolean): void {
  Object.defineProperty(target, `ga-disable-${gaId}`, { configurable: true, get: isDisabled });
}
