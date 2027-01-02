import { describe, expect, it } from 'bun:test';
import sharp, { type Sharp } from 'sharp';

import { createR2Variants } from './r2Variants';

function photo(width: number, height: number): Sharp {
  return sharp({ create: { width, height, channels: 3, background: '#a03050' } });
}

async function sizes(input: Buffer) {
  const variants = await createR2Variants(input);
  return Promise.all(
    variants.map(async ({ body, contentType, name }) => {
      const { format, height, width } = await sharp(body).metadata();
      return { name, contentType, format, width, height };
    }),
  );
}

describe('createR2Variants', () => {
  it('writes three WebP sizes and the link preview', async () => {
    expect(await sizes(await photo(2000, 1000).jpeg().toBuffer())).toEqual([
      { name: '400.webp', contentType: 'image/webp', format: 'webp', width: 400, height: 200 },
      { name: '800.webp', contentType: 'image/webp', format: 'webp', width: 800, height: 400 },
      { name: '1600.webp', contentType: 'image/webp', format: 'webp', width: 1600, height: 800 },
      { name: 'og.jpg', contentType: 'image/jpeg', format: 'jpeg', width: 1200, height: 630 },
    ]);
  });

  it('never enlarges the WebP sizes of a small photo', async () => {
    const result = await sizes(await photo(500, 300).png().toBuffer());
    expect(result.map(({ width }) => width)).toEqual([400, 500, 500, 1200]);
  });

  it('applies the EXIF orientation and strips metadata', async () => {
    const input = await photo(1000, 500)
      .withExif({ IFD0: { Copyright: 'private' } })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    const variants = await createR2Variants(input);
    for (const { body, name } of variants) {
      const metadata = await sharp(body).metadata();
      expect(metadata.exif).toBeUndefined();
      expect(metadata.orientation).toBeUndefined();
      if (name === '400.webp') expect([metadata.width, metadata.height]).toEqual([400, 800]);
    }
  });

  it('rejects images above the pixel limit', async () => {
    const input = await photo(9000, 8000).png().toBuffer();
    await expect(createR2Variants(input)).rejects.toThrow('pixel limit');
  });
});
