'use client';

import type { Category } from '@/features/catalog/types';

import AccordionSection from './AccordionSection';
import OptionGroup from './OptionGroup';
import OptionTile from './OptionTile';

export default function CategoryAccordion({
  categories,
  selectedSlugs,
  availableCategorySlugs,
  onToggle,
}: {
  categories: Category[];
  selectedSlugs: Set<string>;
  availableCategorySlugs: Set<string>;
  onToggle: (slug: string) => void;
}) {
  if (categories.length === 0) return null;
  return (
    <AccordionSection title="Categoría">
      <OptionGroup legend="Categoría">
        {categories.map((category) => {
          const selected = selectedSlugs.has(category.slug);
          const disabled = !selected && !availableCategorySlugs.has(category.slug);
          return (
            <OptionTile key={category.slug} selected={selected} disabled={disabled}>
              <input
                type="checkbox"
                name="categoria"
                value={category.slug}
                aria-label={category.name}
                checked={selected}
                disabled={disabled}
                onChange={() => onToggle(category.slug)}
                className="sr-only"
              />
              <span>{category.name}</span>
            </OptionTile>
          );
        })}
      </OptionGroup>
    </AccordionSection>
  );
}
