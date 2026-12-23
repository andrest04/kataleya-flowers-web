import sharp from 'sharp';

import { R2_IMAGE_WIDTHS, R2_OG_IMAGE, r2VariantName } from './r2Url.ts';

export interface R2Variant {
  name: string;
  contentType: string;
  body: Buffer;
}

export const R2_CACHE_CONTROL = 'public, max-age=31536000, immutable';

const MAX_INPUT_PIXELS = 64_000_000;
const WEBP_QUALITY = 80;
const JPEG_QUALITY = 80;

export async function createR2Variants(input: Buffer): Promise<R2Variant[]> {
  const open = () => sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).autoOrient();

  const webp = R2_IMAGE_WIDTHS.map(async (width) => ({
    name: r2VariantName(width),
    contentType: 'image/webp',
    body: await open().resize({ width, withoutEnlargement: true }).webp({ quality: WEBP_QUALITY }).toBuffer(),
  }));
  const linkPreview = open()
    .resize({ width: R2_OG_IMAGE.width, height: R2_OG_IMAGE.height, fit: 'cover' })
    .flatten({ background: 'white' })
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
    .toBuffer()
    .then((body) => ({ name: R2_OG_IMAGE.name, contentType: 'image/jpeg', body }));

  return Promise.all([...webp, linkPreview]);
}
