import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { NextRequest } from 'next/server';

const requireAdmin = vi.hoisted(() => vi.fn(() => Promise.resolve()));
const usage = vi.hoisted(() => vi.fn(() => Promise.resolve(['Ramo'])));

vi.mock('@/features/admin/utils/auth', () => ({ AdminAuthError: class extends Error {}, requireAdmin }));
vi.mock('@/features/admin/queries/productColors', () => ({ getProductColorUsage: usage }));
vi.mock('@/features/admin/queries/flowerTypes', () => ({ getFlowerTypeUsage: usage }));

const routes = [
  ['product-color-usage', (await import('./product-color-usage/route')).GET],
  ['flower-type-usage', (await import('./flower-type-usage/route')).GET],
] as const;

function request(site: string): NextRequest {
  return new NextRequest('https://site.example/api/admin/usage?name=rojo', { headers: { 'sec-fetch-site': site } });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe.each(routes)('GET /api/admin/%s', (_name, GET) => {
  it('refuses a cross-site request before checking the session', async () => {
    const response = await GET(request('cross-site'));

    expect(response.status).toBe(403);
    expect(requireAdmin).not.toHaveBeenCalled();
    expect(usage).not.toHaveBeenCalled();
  });

  it('still answers a same-origin request from an administrator', async () => {
    const response = await GET(request('same-origin'));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ products: ['Ramo'] });
    expect(requireAdmin).toHaveBeenCalledOnce();
  });
});
