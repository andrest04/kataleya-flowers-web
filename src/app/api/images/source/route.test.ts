import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/admin/utils/auth', () => ({
  AdminAuthError: class extends Error {},
  requireAdmin: () => Promise.resolve(),
}));
vi.mock('@/lib/appwrite/config', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/appwrite/config')>()),
  getAppwriteConfig: () => ({ endpoint: 'https://nyc.cloud.appwrite.io/v1', projectId: 'proj-test' }),
}));

const { GET } = await import('./route');

const fetchMock = vi.fn<typeof fetch>();

function source(url: string): Promise<Response> {
  return GET(new Request(`https://site.example/api/images/source?url=${encodeURIComponent(url)}`));
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('R2_ACCOUNT_ID', 'a'.repeat(32));
  vi.stubEnv('R2_ACCESS_KEY_ID', 'key');
  vi.stubEnv('R2_SECRET_ACCESS_KEY', 'secret');
  vi.stubEnv('R2_BUCKET', 'kataleya-images');
  vi.stubEnv('R2_PUBLIC_URL', 'https://img.example.com');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('GET /api/images/source', () => {
  it.each([
    'https://img.example.com/productos/a/1600.webp',
    'https://nyc.cloud.appwrite.io/v1/storage/buckets/product_images/files/a/view?project=proj-test',
  ])('proxies the owned URL %s without following redirects', async (url) => {
    const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'red' } }).webp().toBuffer();
    fetchMock.mockResolvedValue(new Response(new Uint8Array(image)));

    const response = await source(url);

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/webp');
    expect(fetchMock).toHaveBeenCalledWith(url, { redirect: 'manual' });
  });

  it.each([
    'https://evil.example/productos/a/1600.webp',
    'https://img.example.com@evil.example/productos/a/1600.webp',
    'https://img.example.com/productos/%2e%2e/1600.webp',
    'http://169.254.169.254/latest/meta-data',
  ])('never fetches %s', async (url) => {
    expect((await source(url)).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
