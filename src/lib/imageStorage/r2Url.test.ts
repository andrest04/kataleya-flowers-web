import { describe, expect, it } from 'vitest';

import { openGraphImage, parseR2ImageUrl, r2VariantUrl } from './r2Url';

const URL_1600 = 'https://img.example.com/productos/abc-123/1600.webp';

describe('parseR2ImageUrl', () => {
  it('returns the origin, folder and id of a stored URL', () => {
    expect(parseR2ImageUrl(URL_1600)).toEqual({
      origin: 'https://img.example.com',
      folder: 'productos',
      id: 'abc-123',
    });
  });

  it('does not match Appwrite or local URLs', () => {
    expect(parseR2ImageUrl('https://nyc.cloud.appwrite.io/v1/storage/buckets/product_images/files/a/view?project=p')).toBeNull();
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

describe('openGraphImage', () => {
  it('points R2 photos to the 1200x630 JPEG', () => {
    expect(openGraphImage(URL_1600)).toEqual({
      url: 'https://img.example.com/productos/abc-123/og.jpg',
      width: 1200,
      height: 630,
    });
  });

  it('keeps the original URL for other photos', () => {
    const url = 'https://nyc.cloud.appwrite.io/v1/storage/buckets/product_images/files/a/view?project=p';
    expect(openGraphImage(url)).toEqual({ url });
  });
});
