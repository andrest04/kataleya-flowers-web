'use client';

import NextImage, { type ImageLoaderProps, type ImageProps } from 'next/image';

import { parseR2ImageUrl, r2VariantUrl } from '@/lib/imageStorage/r2Url';
import { isLocalAssetSrc } from '@/lib/localAsset';

function r2Loader({ src, width }: ImageLoaderProps): string {
  return r2VariantUrl(src, width);
}

export default function StoredImage({ unoptimized = false, ...props }: ImageProps) {
  const { src } = props;
  if (typeof src === 'string' && parseR2ImageUrl(src)) {
    return <NextImage {...props} loader={r2Loader} unoptimized={unoptimized} />;
  }
  const isRemote = typeof src === 'string' && !isLocalAssetSrc(src);
  return <NextImage {...props} unoptimized={unoptimized || isRemote} />;
}
