import { parseOwnedStorageUrl } from './ownership';
import { parseOwnedR2Url } from './r2Ownership';
import { buildR2ImageUrl } from './r2Url';

export function canonicalImageUrl(url: string): string | null {
  const r2Image = parseOwnedR2Url(url);
  if (r2Image) return buildR2ImageUrl(r2Image);
  return parseOwnedStorageUrl(url)?.canonicalUrl ?? null;
}

export function isOwnedImageUrl(url: string): boolean {
  return canonicalImageUrl(url) !== null;
}
