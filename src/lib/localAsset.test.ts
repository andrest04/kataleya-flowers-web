import { describe, expect, it } from 'vitest';

import { isLocalAssetSrc } from './localAsset';

describe('isLocalAssetSrc', () => {
  it.each([
    ['/libro-reclamaciones-indecopi.png'],
    ['/images/hero/rosas.jpg'],
  ])('accepts the public asset %s', (src) => {
    expect(isLocalAssetSrc(src)).toBe(true);
  });

  it.each([
    ['https://nyc.cloud.appwrite.io/v1/storage/buckets/product_images/files/file-1/view?project=proj-test'],
    ['//cdn.example.com/a.png'],
    ['/api/images/source?url=x'],
    ['/a.png#frag'],
    ['blob:http://localhost/123'],
    ['data:image/png;base64,AAAA'],
    ['https://example.com/a.png'],
  ])('rejects %s', (src) => {
    expect(isLocalAssetSrc(src)).toBe(false);
  });
});
