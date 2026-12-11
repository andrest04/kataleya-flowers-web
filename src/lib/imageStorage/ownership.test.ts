import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/appwrite/config', () => ({
  APPWRITE_BUCKETS: {
    products: 'product_images',
    categories: 'product_images',
    content: 'product_images',
  },
  getAppwriteConfig: () => ({
    endpoint: 'https://nyc.cloud.appwrite.io/v1',
    projectId: 'proj-test',
  }),
}));

const { isOwnedStorageUrl, isOwnedStorageUrlInFolder, parseOwnedStorageUrl } = await import('./ownership');

function storageUrl(
  bucketId: string,
  options?: { host?: string; project?: string; fileId?: string },
): string {
  const host = options?.host ?? 'nyc.cloud.appwrite.io';
  const project = options?.project ?? 'proj-test';
  const fileId = options?.fileId ?? 'file-1';
  return `https://${host}/v1/storage/buckets/${bucketId}/files/${fileId}/view?project=${project}`;
}

describe('isOwnedStorageUrl', () => {
  it('accepts a view URL on the configured host, project, and bucket', () => {
    expect(isOwnedStorageUrl(storageUrl('product_images'))).toBe(true);
  });

  it('rejects the retired category and content buckets', () => {
    expect(isOwnedStorageUrl(storageUrl('content_images'))).toBe(false);
    expect(isOwnedStorageUrl(storageUrl('category_images'))).toBe(false);
  });

  it('rejects a URL on the wrong host', () => {
    expect(isOwnedStorageUrl(storageUrl('product_images', { host: 'fra.cloud.appwrite.io' }))).toBe(
      false,
    );
  });

  it('rejects a URL whose bucket is not owned', () => {
    expect(isOwnedStorageUrl(storageUrl('other_images'))).toBe(false);
  });

  it('rejects a URL with the wrong project', () => {
    expect(isOwnedStorageUrl(storageUrl('product_images', { project: 'other-project' }))).toBe(
      false,
    );
  });

  it('rejects a non-storage or invalid URL', () => {
    expect(isOwnedStorageUrl('https://nyc.cloud.appwrite.io/v1/not-storage')).toBe(false);
    expect(isOwnedStorageUrl('not-a-url')).toBe(false);
  });
});

describe('isOwnedStorageUrlInFolder', () => {
  it.each(['contenido', 'productos', 'categorias'] as const)(
    'matches a file whose id carries the %s folder prefix',
    (folder) => {
      const url = storageUrl('product_images', { fileId: `${folder}-abc123` });

      expect(isOwnedStorageUrlInFolder(url, folder)).toBe(true);
    },
  );

  it('rejects a file from another folder in the shared bucket', () => {
    const url = storageUrl('product_images', { fileId: 'productos-abc123' });

    expect(isOwnedStorageUrlInFolder(url, 'contenido')).toBe(false);
  });

  it('rejects a file without a folder prefix', () => {
    expect(isOwnedStorageUrlInFolder(storageUrl('product_images'), 'contenido')).toBe(false);
  });

  it('rejects URLs in the retired buckets for any folder', () => {
    expect(isOwnedStorageUrlInFolder(storageUrl('content_images'), 'contenido')).toBe(false);
    expect(isOwnedStorageUrlInFolder(storageUrl('category_images'), 'categorias')).toBe(false);
  });

  it('rejects a URL that is not owned even if the path names the folder bucket', () => {
    expect(
      isOwnedStorageUrlInFolder(
        storageUrl('product_images', { host: 'fra.cloud.appwrite.io' }),
        'contenido',
      ),
    ).toBe(false);
  });
});

describe('parseOwnedStorageUrl', () => {
  const canonical = storageUrl('product_images');

  it('accepts a canonical URL and returns its ids and canonical form', () => {
    expect(parseOwnedStorageUrl(canonical)).toEqual({
      bucketId: 'product_images',
      fileId: 'file-1',
      canonicalUrl: canonical,
    });
  });

  it.each([
    ['a query-string decoy', 'https://nyc.cloud.appwrite.io/v1/locale?x=/storage/buckets/product_images/files/a/view&project=proj-test'],
    ['a fragment-carried pattern', 'https://nyc.cloud.appwrite.io/v1/locale#/storage/buckets/product_images/files/a/view?project=proj-test'],
    ['a dot-segment traversal', 'https://nyc.cloud.appwrite.io/v1/storage/buckets/product_images/files/../../account/view?project=proj-test'],
    ['a percent-encoded traversal', 'https://nyc.cloud.appwrite.io/v1/storage/buckets/product_images/files/%2e%2e/view?project=proj-test'],
    ['a backslash traversal in the file id', 'https://nyc.cloud.appwrite.io/v1/storage/buckets/product_images/files/a\\..\\x/view?project=proj-test'],
    ['duplicated project params', `${canonical}&project=proj-test`],
    ['a duplicated foreign project param', `${canonical}&project=other`],
    ['an extra query param', `${canonical}&mode=admin`],
    ['an http URL', canonical.replace('https:', 'http:')],
    ['userinfo', canonical.replace('https://', 'https://user:pass@')],
    ['a non-special scheme', canonical.replace('https:', 'foo:')],
    ['a wrong bucket', storageUrl('other_images')],
    ['a wrong project', storageUrl('product_images', { project: 'other-project' })],
    ['a wrong endpoint path', canonical.replace('/v1/', '/v2/')],
    ['a missing endpoint path', canonical.replace('/v1/', '/')],
  ])('rejects %s', (_label, url) => {
    expect(parseOwnedStorageUrl(url)).toBeNull();
    expect(isOwnedStorageUrl(url)).toBe(false);
  });
});
