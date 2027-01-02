import { describe, expect, it } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import StoredImage from './StoredImage';

const REMOTE = 'https://photos.example.com/a.jpg';

function render(src: string): string {
  return renderToStaticMarkup(createElement(StoredImage, { src, alt: 'Ramo', width: 640, height: 480 }));
}

describe('StoredImage', () => {
  it('serves other remote images from their original URL', () => {
    const html = render(REMOTE);
    expect(html).toContain(`src="${REMOTE}"`);
    expect(html).not.toContain('/_next/image');
  });

  it('serves R2 photos from the stored sizes', () => {
    const base = 'https://img.example.com/productos/a/';
    const html = renderToStaticMarkup(
      createElement(StoredImage, { src: `${base}1600.webp`, alt: 'Ramo', fill: true, sizes: '100vw' }),
    );
    expect(html).toContain(`${base}800.webp 640w`);
    expect(html).toContain(`${base}1600.webp 1080w`);
    expect(html).not.toContain('/_next/image');
    expect(render(`${base}1600.webp`)).toContain(`${base}800.webp 1x`);
  });

  it('keeps optimizing local assets', () => {
    expect(render('/images/hero/rosas.jpg')).toContain('/_next/image');
  });
});
