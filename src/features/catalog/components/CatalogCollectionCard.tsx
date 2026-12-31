import type { ImageProps } from 'next/image';
import Link from 'next/link';

import Image from '@/components/ui/StoredImage';
import type { CatalogCardProduct } from '@/features/catalog/types';
import { getCardMeta } from '@/features/catalog/utils/cardMeta';
import { getEffectivePrice } from '@/features/catalog/utils/filterProducts';

type CardSize = 'default' | 'compact' | 'grid';

const NAME_CLASSES: Record<CardSize, string> = {
  default: 'text-2xl',
  compact: 'text-xl',
  grid: 'text-lg sm:text-2xl',
};

const PRICE_CLASSES: Record<CardSize, string> = {
  default: 'text-lg',
  compact: 'text-sm',
  grid: 'text-base sm:text-lg',
};

interface CatalogCollectionCardProps {
  product: CatalogCardProduct;
  categorySlug: string;
  onClick?: () => void;
  size?: CardSize;
  sizes?: string;
  preload?: boolean;
  loading?: ImageProps['loading'];
}

export default function CatalogCollectionCard({
  product,
  categorySlug,
  onClick,
  size = 'default',
  sizes,
  preload = false,
  loading,
}: CatalogCollectionCardProps) {
  const effectivePrice = getEffectivePrice(product);
  const imageUrl = product.imageUrl.trim();
  const imageSrc =
    !imageUrl || imageUrl === '/placeholder-product.jpg'
      ? '/catalog-placeholder.svg'
      : imageUrl;
  const meta = getCardMeta(product);
  const formattedPrice = effectivePrice.toLocaleString('es-PE', {
    minimumFractionDigits: effectivePrice % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });

  return (
    <article>
      <Link
        href={`/catalogo/${categorySlug}/${product.slug}`}
        onClick={onClick}
        className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--color-primary)"
      >
        <span className="relative block aspect-[4/5] overflow-hidden rounded-sm bg-(--color-surface)">
          <Image
            src={imageSrc}
            alt=""
            fill
            preload={preload}
            fetchPriority={preload ? 'high' : undefined}
            loading={loading}
            className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.02]"
            sizes={
              sizes ??
              (size === 'compact'
                ? '(max-width: 1024px) 50vw, 25vw'
                : '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw')
            }
          />
        </span>
        <span className="block px-1 pb-2 pt-4 text-center">
          <span
            className={`line-clamp-2 block font-heading leading-tight text-(--color-dark) ${NAME_CLASSES[size]}`}
          >
            {product.name}
          </span>
          {meta && (
            <span className="mt-1 block font-body text-xs leading-snug text-(--color-muted)">
              {meta}
            </span>
          )}
          <span
            className={`mt-1 block font-body leading-none tabular-nums text-(--color-dark) ${PRICE_CLASSES[size]}`}
          >
            {product.priceTable?.length ? 'Desde ' : ''}S/ {formattedPrice}
          </span>
        </span>
      </Link>
    </article>
  );
}
