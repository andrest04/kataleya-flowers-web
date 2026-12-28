'use client';

import Image from '@/components/ui/StoredImage';

interface SearchResultItemProps {
  imageUrl: string;
  name: string;
  subtitle: string;
  price: string;
}

export default function SearchResultItem({
  imageUrl,
  name,
  subtitle,
  price,
}: SearchResultItemProps) {
  return (
    <div className="flex w-full items-center gap-3 border-b border-(--color-border) px-4 py-3 text-left transition-colors duration-150 hover:bg-(--color-surface)">
      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg">
        <Image
          src={imageUrl}
          alt=""
          fill
          sizes="40px"
          className="object-cover"
        />
      </div>
      <div className="min-w-0 flex-1">
        <p
          className="truncate text-sm font-medium"
          style={{ color: 'var(--color-dark)', fontFamily: 'var(--font-body)' }}
        >
          {name}
        </p>
        <p
          className="truncate text-xs"
          style={{ color: 'var(--color-muted)', fontFamily: 'var(--font-body)' }}
        >
          {subtitle}
        </p>
      </div>
      <span
        className="shrink-0 text-sm font-medium"
        style={{ color: 'var(--color-primary)', fontFamily: 'var(--font-body)' }}
      >
        {price}
      </span>
    </div>
  );
}
