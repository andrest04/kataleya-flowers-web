'use client';

import { GoogleAnalytics } from '@next/third-parties/google';
import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';

import {
  type AnalyticsMode,
  analyticsState,
  installGaDisableFlag,
  isAnalyticsDisabled,
} from '@/lib/analyticsConsent';

import ConsentNotice from './ConsentNotice';
import { getConsent, isSettingsOpen, saveConsent, subscribeToConsent } from './consentStore';

interface AnalyticsConsentProps {
  gaId: string;
  mode: AnalyticsMode;
}

function getServerConsent(): undefined {
  return undefined;
}

function getServerSettingsOpen(): boolean {
  return false;
}

export default function AnalyticsConsent({ gaId, mode }: AnalyticsConsentProps) {
  const pathname = usePathname();
  const consent = useSyncExternalStore(subscribeToConsent, getConsent, getServerConsent);
  const settingsOpen = useSyncExternalStore(subscribeToConsent, isSettingsOpen, getServerSettingsOpen);
  const { loadAnalytics, showNotice } = analyticsState({ consent, mode, pathname });

  useEffect(() => {
    installGaDisableFlag(window, gaId, () => isAnalyticsDisabled(getConsent(), window.location.pathname));
  }, [gaId]);

  return (
    <>
      {showNotice || settingsOpen ? (
        <ConsentNotice consent={consent ?? null} shouldFocus={settingsOpen} onChoose={saveConsent} />
      ) : null}
      {loadAnalytics ? <GoogleAnalytics gaId={gaId} /> : null}
    </>
  );
}
