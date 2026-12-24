'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

import { catalogPillClass } from '@/features/catalog/components/catalogPill';
import type { Category } from '@/features/catalog/types';

interface CatalogCategoryStripProps {
  categories: Category[];
  activeSlug?: string;
}

export default function CatalogCategoryStrip({
  categories,
  activeSlug,
}: CatalogCategoryStripProps) {
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const activeLink = list?.querySelector('[aria-current="page"]');
    if (!list || !activeLink) return;

    const listBox = list.getBoundingClientRect();
    const linkBox = activeLink.getBoundingClientRect();
    const offsetToCenter = (listBox.width - linkBox.width) / 2;
    list.scrollLeft += linkBox.left - listBox.left - offsetToCenter;
  }, [activeSlug]);

  return (
    <nav aria-label="Categorías del catálogo">
      <ul
        ref={listRef}
        className="-mx-2 flex gap-2 overflow-x-auto px-2 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {categories.map((category) => {
          const isActive = category.slug === activeSlug;
          return (
            <li key={category.id} className="shrink-0">
              <Link
                href={`/catalogo/${category.slug}`}
                aria-current={isActive ? 'page' : undefined}
                className={catalogPillClass(isActive ? 'active' : 'idle')}
              >
                {category.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
