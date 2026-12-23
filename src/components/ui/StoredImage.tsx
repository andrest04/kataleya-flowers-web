import NextImage, { type ImageProps } from 'next/image';

import { isLocalAssetSrc } from '@/lib/localAsset';

export default function StoredImage({ unoptimized = false, ...props }: ImageProps) {
  const isRemote = typeof props.src === 'string' && !isLocalAssetSrc(props.src);
  return <NextImage {...props} unoptimized={unoptimized || isRemote} />;
}
