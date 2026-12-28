import type { AllowedImageFolder } from './types';

export const R2_IMAGE_WIDTHS = [400, 800, 1600] as const;
export const IMAGE_SIZES = [32, 48, 64, 96, 128, 256, 384];
export const IMAGE_DEVICE_SIZES = [...R2_IMAGE_WIDTHS, 640, 1080, 1200, 1920, 2048, 3840].toSorted((a, b) => a - b);
export const R2_OG_IMAGE = { name: 'og.jpg', width: 1200, height: 630 } as const;

const LARGEST_WIDTH = R2_IMAGE_WIDTHS[R2_IMAGE_WIDTHS.length - 1];
const STORED_URL =
  /^(https:\/\/[a-z0-9.-]+(?::\d+)?)\/(productos|categorias|contenido)\/([A-Za-z0-9][A-Za-z0-9._-]{0,63})\/1600\.webp$/;

export interface R2ImageUrl {
  origin: string;
  folder: AllowedImageFolder;
  id: string;
}

export interface OpenGraphImage {
  url: string;
  width?: number;
  height?: number;
}

export function r2VariantName(width: number): string {
  return `${width}.webp`;
}

export function r2ImageKey(folder: AllowedImageFolder, id: string, name: string): string {
  return `${folder}/${id}/${name}`;
}

export function buildR2ImageUrl({ folder, id, origin }: R2ImageUrl): string {
  return `${origin}/${r2ImageKey(folder, id, r2VariantName(LARGEST_WIDTH))}`;
}

export function parseR2ImageUrl(url: string): R2ImageUrl | null {
  const match = STORED_URL.exec(url);
  if (!match) return null;
  return { origin: match[1], folder: match[2] as AllowedImageFolder, id: match[3] };
}

export function r2VariantUrl(url: string, requestedWidth: number): string {
  const image = parseR2ImageUrl(url);
  if (!image) return url;
  const width = R2_IMAGE_WIDTHS.find((stored) => stored >= requestedWidth) ?? LARGEST_WIDTH;
  return `${image.origin}/${r2ImageKey(image.folder, image.id, r2VariantName(width))}`;
}

export function openGraphImage(url: string): OpenGraphImage {
  const image = parseR2ImageUrl(url);
  if (!image) return { url };
  const { height, name, width } = R2_OG_IMAGE;
  return { url: `${image.origin}/${r2ImageKey(image.folder, image.id, name)}`, width, height };
}
