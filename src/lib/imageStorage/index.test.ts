import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ImageStorageProvider } from './types';

function fakeProvider(host: string) {
  const isOwnedUrl = (url: string) => url.startsWith(`https://${host}/`);
  return {
    upload: vi.fn<ImageStorageProvider['upload']>().mockResolvedValue(`https://${host}/new`),
    delete: vi.fn<ImageStorageProvider['delete']>().mockResolvedValue(true),
    deleteMany: vi.fn<ImageStorageProvider['deleteMany']>().mockResolvedValue(true),
    isOwnedUrl,
    isOwnedUrlInFolder: (url: string, folder: string) => isOwnedUrl(url) && url.includes(folder),
  };
}

const appwrite = fakeProvider('appwrite');
const r2 = fakeProvider('r2');

vi.mock('./appwriteProvider', () => ({ appwriteImageStorageProvider: appwrite }));
vi.mock('./r2Provider', () => ({ r2ImageStorageProvider: r2 }));

const { imageStorage } = await import('./index');

const INPUT = { folder: 'productos', buffer: Buffer.from('x'), filename: 'a.png', mimeType: 'image/png' } as const;
const R2_ENV = {
  R2_ACCOUNT_ID: 'a'.repeat(32),
  R2_ACCESS_KEY_ID: 'key',
  R2_SECRET_ACCESS_KEY: 'secret',
  R2_BUCKET: 'kataleya-images',
  R2_PUBLIC_URL: 'https://img.example.com',
};

beforeEach(() => {
  vi.clearAllMocks();
  for (const name of Object.keys(R2_ENV)) vi.stubEnv(name, '');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('imageStorage', () => {
  it('uploads to Appwrite while R2 is not configured', async () => {
    await expect(imageStorage.upload(INPUT)).resolves.toBe('https://appwrite/new');
    expect(r2.upload).not.toHaveBeenCalled();
  });

  it('uploads to R2 once every variable is set', async () => {
    for (const [name, value] of Object.entries(R2_ENV)) vi.stubEnv(name, value);
    await expect(imageStorage.upload(INPUT)).resolves.toBe('https://r2/new');
    expect(appwrite.upload).not.toHaveBeenCalled();
  });

  it('refuses to upload anywhere with a partial configuration', async () => {
    vi.stubEnv('R2_BUCKET', 'kataleya-images');
    await expect(imageStorage.upload(INPUT)).rejects.toThrow('R2_ACCOUNT_ID');
    expect(appwrite.upload).not.toHaveBeenCalled();
    expect(r2.upload).not.toHaveBeenCalled();
  });

  it('deletes each photo from the storage that owns it', async () => {
    await expect(imageStorage.delete('https://r2/a')).resolves.toBe(true);
    await expect(imageStorage.delete('https://appwrite/a')).resolves.toBe(true);
    expect(r2.delete.mock.calls).toEqual([['https://r2/a']]);
    expect(appwrite.delete.mock.calls).toEqual([['https://appwrite/a']]);
  });

  it('splits deleteMany and reports a failure on either side', async () => {
    const urls = ['https://r2/a', 'https://appwrite/a'];
    await expect(imageStorage.deleteMany(urls)).resolves.toBe(true);
    r2.deleteMany.mockResolvedValueOnce(false);
    await expect(imageStorage.deleteMany(urls)).resolves.toBe(false);
  });

  it('accepts both storages in the ownership checks', () => {
    expect(imageStorage.isOwnedUrl('https://r2/a')).toBe(true);
    expect(imageStorage.isOwnedUrl('https://appwrite/a')).toBe(true);
    expect(imageStorage.isOwnedUrl('https://other/a')).toBe(false);
    expect(imageStorage.isOwnedUrlInFolder('https://r2/contenido', 'contenido')).toBe(true);
    expect(imageStorage.isOwnedUrlInFolder('https://r2/contenido', 'productos')).toBe(false);
  });
});
