import { describe, expect, it } from 'bun:test';

import {
  analyticsMode,
  analyticsState,
  installGaDisableFlag,
  isAnalyticsBlockedPath,
  isAnalyticsDisabled,
  parseConsent,
} from './analyticsConsent';

describe('analyticsMode', () => {
  it('is live only in production', () => {
    expect(analyticsMode({ VERCEL_ENV: 'production' })).toBe('live');
    expect(analyticsMode({ VERCEL_ENV: 'production', ANALYTICS_CONSENT_PREVIEW: '1' })).toBe('live');
    expect(analyticsMode({ VERCEL_ENV: 'preview' })).toBe('off');
    expect(analyticsMode({})).toBe('off');
    expect(analyticsMode({ ANALYTICS_CONSENT_PREVIEW: '1' })).toBe('preview');
  });
});

describe('parseConsent', () => {
  it('reads only the two stored choices', () => {
    expect(parseConsent('accepted')).toBe('accepted');
    expect(parseConsent('rejected')).toBe('rejected');
    expect(parseConsent(null)).toBeNull();
    expect(parseConsent('yes')).toBeNull();
  });
});

describe('isAnalyticsBlockedPath', () => {
  it('matches the complaints book only', () => {
    expect(isAnalyticsBlockedPath('/libro-de-reclamaciones')).toBe(true);
    expect(isAnalyticsBlockedPath('/libro-de-reclamaciones/')).toBe(true);
    expect(isAnalyticsBlockedPath('/catalogo')).toBe(false);
    expect(isAnalyticsBlockedPath('/')).toBe(false);
  });
});

describe('analyticsState', () => {
  const live = { mode: 'live', pathname: '/' } as const;

  it('asks and loads nothing while unset', () => {
    expect(analyticsState({ ...live, consent: null })).toEqual({ showNotice: true, loadAnalytics: false });
  });

  it('stays silent before the stored choice is known', () => {
    expect(analyticsState({ ...live, consent: undefined })).toEqual({ showNotice: false, loadAnalytics: false });
  });

  it('loads only after acceptance', () => {
    expect(analyticsState({ ...live, consent: 'accepted' })).toEqual({ showNotice: false, loadAnalytics: true });
    expect(analyticsState({ ...live, consent: 'rejected' })).toEqual({ showNotice: false, loadAnalytics: false });
  });

  it('neither asks nor loads on the blocked path', () => {
    for (const consent of [null, 'accepted'] as const) {
      expect(analyticsState({ mode: 'live', consent, pathname: '/libro-de-reclamaciones' })).toEqual({
        showNotice: false,
        loadAnalytics: false,
      });
    }
  });

  it('never loads in preview and never asks when off', () => {
    expect(analyticsState({ mode: 'preview', consent: null, pathname: '/' }).showNotice).toBe(true);
    expect(analyticsState({ mode: 'preview', consent: 'accepted', pathname: '/' }).loadAnalytics).toBe(false);
    expect(analyticsState({ mode: 'off', consent: null, pathname: '/' })).toEqual({
      showNotice: false,
      loadAnalytics: false,
    });
  });
});

describe('installGaDisableFlag', () => {
  it('answers from the current consent and path at read time', () => {
    const target: Record<string, unknown> = {};
    let consent: 'accepted' | 'rejected' = 'accepted';
    let pathname = '/';
    installGaDisableFlag(target, 'G-TEST', () => isAnalyticsDisabled(consent, pathname));

    expect(target['ga-disable-G-TEST']).toBe(false);
    pathname = '/libro-de-reclamaciones';
    expect(target['ga-disable-G-TEST']).toBe(true);
    pathname = '/';
    consent = 'rejected';
    expect(target['ga-disable-G-TEST']).toBe(true);
    installGaDisableFlag(target, 'G-TEST', () => false);
    expect(target['ga-disable-G-TEST']).toBe(false);
  });
});
