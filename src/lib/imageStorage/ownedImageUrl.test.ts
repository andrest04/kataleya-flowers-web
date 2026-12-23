import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/appwrite/config', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/appwrite/config')>()),
  getAppwriteConfig: () => ({
    endpoint: 'https://nyc.cloud.appwrite.io/v1',
    projectId: 'proj-test',
  }),
}));

const { canonicalImageUrl, isOwnedImageUrl } = await import('./ownedImageUrl');
const { isOwnedR2UrlInFolder } = await import('./r2Ownership');

const APPWRITE = 'https://nyc.cloud.appwrite.io/v1/storage/buckets/product_images/files/file-1/view?project=proj-test';
const R2 = 'https://img.example.com/productos/file-1/1600.webp';

beforeEach(() => {
  vi.stubEnv('R2_ACCOUNT_ID', 'a'.repeat(32));
  vi.stubEnv('R2_ACCESS_KEY_ID', 'key');
  vi.stubEnv('R2_SECRET_ACCESS_KEY', 'secret');
  vi.stubEnv('R2_BUCKET', 'kataleya-images');
  vi.stubEnv('R2_PUBLIC_URL', 'https://img.example.com');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('canonicalImageUrl', () => {
  it.each([APPWRITE, R2])('accepts %s', (url) => {
    expect(canonicalImageUrl(url)).toBe(url);
    expect(isOwnedImageUrl(url)).toBe(true);
  });

  it.each([
    ['a foreign host', 'https://evil.example/productos/file-1/1600.webp'],
    ['a lookalike subdomain', 'https://img.example.com.evil.example/productos/file-1/1600.webp'],
    ['a different port', 'https://img.example.com:8443/productos/file-1/1600.webp'],
    ['an http URL', R2.replace('https:', 'http:')],
    ['a non-special scheme', R2.replace('https:', 'foo:')],
    ['userinfo', R2.replace('https://', 'https://user:pass@')],
    ['the public host as userinfo', 'https://img.example.com@evil.example/productos/file-1/1600.webp'],
    ['a query-string decoy', 'https://img.example.com/other?x=/productos/file-1/1600.webp'],
    ['a query string', `${R2}?x=1`],
    ['a fragment-carried pattern', 'https://img.example.com/other#/productos/file-1/1600.webp'],
    ['a fragment', `${R2}#a`],
    ['a dot-segment traversal', 'https://img.example.com/productos/../secret/1600.webp'],
    ['a dot-segment id', 'https://img.example.com/productos/../1600.webp'],
    ['a percent-encoded traversal', 'https://img.example.com/productos/%2e%2e/1600.webp'],
    ['a percent-encoded slash', 'https://img.example.com/productos/a%2fb/1600.webp'],
    ['a backslash traversal', 'https://img.example.com/productos/a\\..\\b/1600.webp'],
    ['an unknown folder', 'https://img.example.com/otros/file-1/1600.webp'],
    ['an unknown size', 'https://img.example.com/productos/file-1/1200.webp'],
    ['a size that is never stored in the database', 'https://img.example.com/productos/file-1/400.webp'],
    ['a trailing segment', `${R2}/x`],
    ['a trailing newline', `${R2}\n`],
    ['a leading space', ` ${R2}`],
    ['a missing id', 'https://img.example.com/productos/1600.webp'],
    ['a relative path', '/productos/file-1/1600.webp'],
  ])('rejects %s', (_label, url) => {
    expect(canonicalImageUrl(url)).toBeNull();
    expect(isOwnedImageUrl(url)).toBe(false);
  });

  it('rejects R2 URLs and keeps Appwrite ones while R2 is not configured', () => {
    vi.unstubAllEnvs();
    expect(isOwnedImageUrl(R2)).toBe(false);
    expect(isOwnedImageUrl(APPWRITE)).toBe(true);
  });
});

describe('isOwnedR2UrlInFolder', () => {
  it('compares the folder of an owned URL', () => {
    expect(isOwnedR2UrlInFolder(R2, 'productos')).toBe(true);
    expect(isOwnedR2UrlInFolder(R2, 'contenido')).toBe(false);
    expect(isOwnedR2UrlInFolder(R2.replace('img.', 'cdn.'), 'productos')).toBe(false);
  });
});
