import { parseOwnedR2Url } from './r2Ownership';
import { buildR2ImageUrl } from './r2Url';

export function canonicalImageUrl(url: string): string | null {
  const r2Image = parseOwnedR2Url(url);
  return r2Image && buildR2ImageUrl(r2Image);
}

export function isOwnedImageUrl(url: string): boolean {
  return canonicalImageUrl(url) !== null;
}
