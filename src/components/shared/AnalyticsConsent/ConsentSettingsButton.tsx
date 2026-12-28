'use client';

import { openConsentSettings } from './consentStore';

export default function ConsentSettingsButton() {
  return (
    <button
      type="button"
      onClick={(event) => openConsentSettings(event.currentTarget)}
      className="block cursor-pointer py-1.5 text-left transition-colors hover:text-(--color-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
    >
      Preferencias de analítica
    </button>
  );
}
