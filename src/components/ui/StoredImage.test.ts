import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import StoredImage from './StoredImage';

const STORED = 'https://nyc.cloud.appwrite.io/v1/storage/buckets/product_images/files/file-1/view?project=proj-test';

function render(src: string): string {
  return renderToStaticMarkup(createElement(StoredImage, { src, alt: 'Ramo', width: 640, height: 480 }));
}

describe('StoredImage', () => {
  it('serves stored images from their original URL', () => {
    const html = render(STORED);
    expect(html).toContain(`src="${STORED}"`);
    expect(html).not.toContain('/preview');
    expect(html).not.toContain('/_next/image');
  });

  it('keeps optimizing local assets', () => {
    expect(render('/images/hero/rosas.jpg')).toContain('/_next/image');
  });
});
