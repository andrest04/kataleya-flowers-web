import { describe, expect, it } from 'bun:test';

import {
  IMAGE_DEVICE_SIZES,
  IMAGE_SIZES,
  openGraphImage,
  parseR2ImageUrl,
  r2VariantUrl,
} from './r2Url';

const URL_1600 = 'https://img.example.com/productos/abc-123/1600.webp';

describe('parseR2ImageUrl', () => {
  it('returns the origin, folder and id of a stored URL', () => {
    expect(parseR2ImageUrl(URL_1600)).toEqual({
      origin: 'https://img.example.com',
      folder: 'productos',
      id: 'abc-123',
    });
  });

  it('does not match other or local URLs', () => {
    expect(parseR2ImageUrl('https://photos.example.com/a.jpg')).toBeNull();
    expect(parseR2ImageUrl('/images/hero/rosas.jpg')).toBeNull();
  });
});

describe('r2VariantUrl', () => {
  it.each([
    [1, 400],
    [400, 400],
    [401, 800],
    [800, 800],
    [801, 1600],
    [1600, 1600],
    [3840, 1600],
  ])('serves a %i px request with the %i px file', (requested, stored) => {
    expect(r2VariantUrl(URL_1600, requested)).toBe(`https://img.example.com/productos/abc-123/${stored}.webp`);
  });

  it('returns other URLs unchanged', () => {
    expect(r2VariantUrl('/images/a.jpg', 400)).toBe('/images/a.jpg');
  });
});

describe('configured image widths', () => {
  const widths = [...IMAGE_SIZES, ...IMAGE_DEVICE_SIZES].toSorted((a, b) => a - b);
  const download = (needed: number) =>
    r2VariantUrl(URL_1600, widths.find((width) => width >= needed) ?? widths[widths.length - 1]);

  it.each([
    [40, 400],
    [96, 400],
    [390, 400],
    [400, 400],
    [401, 800],
    [780, 800],
    [800, 800],
    [801, 1600],
    [1170, 1600],
  ])('downloads for %i needed pixels the %i px file', (needed, stored) => {
    expect(download(needed)).toBe(`https://img.example.com/productos/abc-123/${stored}.webp`);
  });

  it('keeps image sizes below device sizes and covers large local assets', () => {
    expect(Math.max(...IMAGE_SIZES)).toBeLessThan(Math.min(...IMAGE_DEVICE_SIZES));
    expect(IMAGE_DEVICE_SIZES).toContain(1920);
    expect(IMAGE_SIZES).toEqual(expect.arrayContaining([48, 96]));
  });
});

describe('openGraphImage', () => {
  it('points R2 photos to the 1200x630 JPEG', () => {
    expect(openGraphImage(URL_1600)).toEqual({
      url: 'https://img.example.com/productos/abc-123/og.jpg',
      width: 1200,
      height: 630,
    });
  });

  it('keeps the original URL for other photos', () => {
    const url = 'https://photos.example.com/a.jpg';
    expect(openGraphImage(url)).toEqual({ url });
  });
});
