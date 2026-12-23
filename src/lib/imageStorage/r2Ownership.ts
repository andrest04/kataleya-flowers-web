import { getR2Config } from './r2Config';
import { parseR2ImageUrl, type R2ImageUrl } from './r2Url';
import type { AllowedImageFolder } from './types';

export function parseOwnedR2Url(url: string): R2ImageUrl | null {
  const image = parseR2ImageUrl(url);
  if (!image) return null;
  return image.origin === getR2Config()?.publicOrigin ? image : null;
}

export function isOwnedR2Url(url: string): boolean {
  return parseOwnedR2Url(url) !== null;
}

export function isOwnedR2UrlInFolder(url: string, folder: AllowedImageFolder): boolean {
  return parseOwnedR2Url(url)?.folder === folder;
}
