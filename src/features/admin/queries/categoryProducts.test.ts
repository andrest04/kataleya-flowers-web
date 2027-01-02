import { beforeEach, describe, expect, it, vi } from 'bun:test';

const listAdminPage = vi.fn();

vi.mock('@/features/admin/utils/auth', () => ({ requireAdmin: () => Promise.resolve() }));
vi.mock('@/lib/database/repositories/products', () => ({ productsRepository: { listAdminPage } }));

const { getAdminCategoryProducts } = await import('./products');

beforeEach(() => {
  listAdminPage.mockReset();
});

describe('getAdminCategoryProducts', () => {
  it('lists every product of a category larger than one admin page', async () => {
    const products = Array.from({ length: 27 }, (_, index) => ({ id: `product-${index}` }));
    listAdminPage.mockImplementation(({ page, pageSize }: { page: number; pageSize: number }) => ({
      items: products.slice((page - 1) * pageSize, page * pageSize),
      total: products.length,
      page,
      pageSize,
    }));

    const result = await getAdminCategoryProducts('category-1', 1);

    expect(result.items).toHaveLength(27);
    expect(listAdminPage).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'category-1' }));
  });
});
