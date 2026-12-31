import Link from 'next/link';

import NewTabHint from '@/components/ui/NewTabHint';
import { whatsappWithMessage } from '@/lib/contactLinks';
import { isExternalHttpsHref } from '@/lib/safeHref';
import type { VisibleAnnouncement } from '@/lib/siteSettings';

interface AnnouncementBarProps {
  announcement: VisibleAnnouncement | null;
  phone: string;
  whatsappDefault: string;
}

const TEXT_CLASS =
  'flex min-w-0 items-center gap-[0.3em] font-body text-xs leading-none tracking-[0.01em] text-(--color-cream) sm:text-sm';

const CTA_CLASS =
  'hit-area shrink-0 cursor-pointer font-semibold whitespace-nowrap underline underline-offset-2';

export default function AnnouncementBar({
  announcement,
  phone,
  whatsappDefault,
}: AnnouncementBarProps) {
  if (!announcement) return null;

  if (announcement.kind === 'fallback') {
    const href = whatsappWithMessage(phone, whatsappDefault);
    return (
      <div className="flex h-8 items-center sm:h-10 justify-center bg-(--color-primary) px-4 text-center">
        <p className={TEXT_CLASS}>
          <span className="hidden sm:inline">Flores frescas para cada ocasión.</span>
          <span className="sm:hidden">Flores frescas.</span>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={CTA_CLASS}
          >
            Pedir por WhatsApp
            <NewTabHint />
          </a>
        </p>
      </div>
    );
  }

  const isExternal = isExternalHttpsHref(announcement.ctaHref);

  return (
    <div className="flex h-8 items-center sm:h-10 justify-center bg-(--color-primary) px-4 text-center">
      <p className={TEXT_CLASS}>
        <span className="truncate py-1">{announcement.text}</span>
        {isExternal ? (
          <a
            href={announcement.ctaHref}
            target="_blank"
            rel="noopener noreferrer"
            className={CTA_CLASS}
          >
            {announcement.ctaLabel}
            <NewTabHint />
          </a>
        ) : (
          <Link href={announcement.ctaHref} className={CTA_CLASS}>
            {announcement.ctaLabel}
          </Link>
        )}
      </p>
    </div>
  );
}
