'use client';

import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

import Button from '@/components/ui/Button';
import type { Consent } from '@/lib/analyticsConsent';

interface ConsentNoticeProps {
  consent: Consent | null;
  onChoose: (consent: Consent) => void;
  shouldFocus: boolean;
}

const CURRENT_CHOICE: Record<Consent, string> = {
  accepted: 'Ahora están aceptadas.',
  rejected: 'Ahora están rechazadas.',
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
      aria-label="Preferencias de cookies"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-50 rounded-xl border border-(--color-border) bg-(--color-white) p-4 text-(--color-dark) shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) lg:right-auto lg:bottom-4 lg:left-4 lg:w-80"
    >
      <p className="text-center font-body text-sm text-pretty">
        Usamos cookies para saber qué páginas se visitan y mejorar la web.
        {shouldFocus ? ' Las gestiona Google Analytics.' : null}
        {consent ? ` ${CURRENT_CHOICE[consent]}` : null}
      </p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" className="flex-1" onClick={() => onChoose('accepted')}>
          Aceptar
        </Button>
        {shouldFocus ? (
          <Button variant="secondary" size="sm" className="flex-1" onClick={() => onChoose('rejected')}>
            Rechazar
          </Button>
        ) : (
          <button
            type="button"
            aria-label="Rechazar cookies"
            title="Rechazar cookies"
            onClick={() => onChoose('rejected')}
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-(--color-border) transition-colors hover:text-(--color-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>
    </section>
  );
}
