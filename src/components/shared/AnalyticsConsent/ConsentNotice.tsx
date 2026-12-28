'use client';

import { useEffect, useRef } from 'react';

import Button from '@/components/ui/Button';
import type { Consent } from '@/lib/analyticsConsent';

interface ConsentNoticeProps {
  consent: Consent | null;
  onChoose: (consent: Consent) => void;
  shouldFocus: boolean;
}

const CURRENT_CHOICE: Record<Consent, string> = {
  accepted: 'Ahora la tienes aceptada.',
  rejected: 'Ahora la tienes rechazada.',
};

export default function ConsentNotice({ consent, onChoose, shouldFocus }: ConsentNoticeProps) {
  const noticeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (shouldFocus) noticeRef.current?.focus();
  }, [shouldFocus]);

  return (
    <section
      ref={noticeRef}
      tabIndex={-1}
      aria-labelledby="analytics-consent-title"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-50 rounded-xl border border-(--color-border) bg-(--color-white) p-4 text-(--color-dark) shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) lg:right-auto lg:bottom-4 lg:left-4 lg:w-96"
    >
      <h2 id="analytics-consent-title" className="font-body text-sm font-semibold">
        Analítica del sitio
      </h2>
      <p className="mt-1 font-body text-sm text-pretty">
        ¿Nos permites usar Google Analytics para saber qué páginas se visitan?
        {consent ? ` ${CURRENT_CHOICE[consent]}` : null}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="secondary" size="sm" onClick={() => onChoose('accepted')}>
          Aceptar analítica
        </Button>
        <Button variant="secondary" size="sm" onClick={() => onChoose('rejected')}>
          Rechazar analítica
        </Button>
      </div>
    </section>
  );
}
