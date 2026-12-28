import { type Consent, CONSENT_STORAGE_KEY, parseConsent } from '@/lib/analyticsConsent';

const listeners = new Set<() => void>();
let unsavedChoice: Consent | null = null;
let settingsTrigger: HTMLElement | null = null;

function notify(): void {
  listeners.forEach((listener) => listener());
}

export function subscribeToConsent(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function getConsent(): Consent | null {
  try {
    return parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY)) ?? unsavedChoice;
  } catch {
    return unsavedChoice;
  }
}

export function isSettingsOpen(): boolean {
  return settingsTrigger !== null;
}

export function openConsentSettings(trigger: HTMLElement): void {
  settingsTrigger = trigger;
  notify();
}

export function saveConsent(consent: Consent): void {
  unsavedChoice = consent;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, consent);
  } catch (error) {
    console.warn('The analytics choice could not be stored on this device', error);
  }
  const trigger = settingsTrigger;
  settingsTrigger = null;
  notify();
  trigger?.focus();
}
