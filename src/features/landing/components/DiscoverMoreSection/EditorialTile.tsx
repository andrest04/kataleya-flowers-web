import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode } from 'react';

import NewTabHint from '@/components/ui/NewTabHint';
import Image from '@/components/ui/StoredImage';

interface EditorialTileProps {
  readonly cover?: ReactNode;
  readonly description: string;
  readonly external?: boolean;
  readonly href: string;
  readonly Icon: LucideIcon;
  readonly imageSrc: string;
  readonly preview?: boolean;
  readonly title: string;
}

export default function EditorialTile({
  cover,
  description,
  external,
  href,
  Icon,
  imageSrc,
  preview = false,
  title,
}: EditorialTileProps) {
  const content = (
    <>
      <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-(--color-surface) outline outline-1 -outline-offset-1 outline-black/10">
        {imageSrc ? (
          <Image
            src={imageSrc}
            alt=""
            fill
            sizes="(max-width: 1023px) 100vw, 33vw"
            className="object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-out motion-safe:group-hover:scale-[1.03]"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center"
            style={{
              background:
                'linear-gradient(160deg, color-mix(in srgb, var(--color-primary) 10%, var(--color-surface)), color-mix(in srgb, var(--color-primary) 22%, var(--color-surface)))',
            }}
          >
            <span
              className="flex size-28 items-center justify-center rounded-full border border-(--color-primary)/25 sm:size-32"
              style={{ background: 'color-mix(in srgb, var(--color-cream) 70%, transparent)' }}
            >
              <Icon className="size-12 text-(--color-primary) sm:size-14" strokeWidth={1.4} />
            </span>
          </div>
        )}
        {cover}
      </div>
      <div className="pt-7 text-center">
        <div className="flex items-center justify-center gap-3">
          <Icon className="h-6 w-6 shrink-0 text-(--color-primary) sm:h-7 sm:w-7" aria-hidden="true" />
          <h3 className="font-heading text-2xl text-(--color-dark) lg:text-3xl">{title}</h3>
        </div>
        <p className="mt-3 text-base text-balance text-(--color-muted) lg:text-lg">{description}</p>
      </div>
    </>
  );

  const className =
    'group block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)';

  if (preview) {
    return <div className={className}>{content}</div>;
  }

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {content}
        <NewTabHint />
      </a>
    );
  }

  return (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}
