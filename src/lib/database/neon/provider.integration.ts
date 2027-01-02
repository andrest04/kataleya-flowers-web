import { randomUUID } from 'node:crypto';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'bun:test';
import type { Pool } from 'pg';

import { ConflictError } from '../errors';
import type { DocumentRecord, DocumentStore } from '../types';
import { withVerifiedTls } from './connection';
import { createNeonPool } from './pool';
import { createNeonDocumentStore } from './provider';
import { NEON_TABLE_NAMES, NEON_TABLES } from './schema';

const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}\+00:00$/;

type Row = DocumentRecord & Record<string, unknown>;

let pool: Pool;
let store: DocumentStore;
const run = `it-${randomUUID().slice(0, 8)}`;
const newId = () => `${run}-${randomUUID()}`.slice(0, 64);

function category(slug: string, displayOrder = 900_000) {
  return {
    name: 'Prueba',
    slug: `${run}-${slug}`,
    description: 'Prueba',
    image_url: null,
    display_order: displayOrder,
    is_active: false,
    is_featured: false,
  };
}

function product(categoryId: string, slug: string) {
  return { ...category(slug), image_url: 'https://example.com/a.webp', category_id: categoryId, price: 149.9 };
}

beforeAll(() => {
  const url = process.env.NEON_TEST_DATABASE_URL;
  if (!url) throw new Error('NEON_TEST_DATABASE_URL is required. Never point it at production.');
  pool = createNeonPool(withVerifiedTls(url));
  store = createNeonDocumentStore(pool);
});

afterEach(async () => {
  for (const table of ['products', 'categories', 'counters', 'rate_limits']) {
    await pool.query(`DELETE FROM ${table} WHERE id LIKE $1`, [`${run}%`]);
  }
});

afterAll(async () => {
  await pool.end();
});

describe('schema', () => {
  it('matches the columns the store is allowed to use', async () => {
    const { rows } = await pool.query<{ table_name: string; column_name: string }>(
      "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'",
    );
    for (const table of NEON_TABLE_NAMES) {
      const actual = rows.filter((row) => row.table_name === table).map((row) => row.column_name);
      expect(actual.sort()).toEqual(
        ['id', 'sequence', 'created_at', 'updated_at', ...NEON_TABLES[table]].sort(),
      );
    }
  });
});

describe('documents', () => {
  it('creates, reads, updates and deletes', async () => {
    const id = newId();
    const created = await store.create<Row>('categories', id, category('crud'));
    expect(created).toMatchObject({ id, name: 'Prueba', image_url: null, occasion: null, is_active: false });
    expect(created.createdAt).toMatch(TIMESTAMP);
    expect(created).not.toHaveProperty('sequence');

    const updated = await store.update<Row>('categories', id, { name: 'Otra' });
    expect(updated.name).toBe('Otra');
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.updatedAt >= created.updatedAt).toBe(true);
    expect(await store.getById('categories', id)).toEqual(updated);

    await store.delete('categories', id);
    expect(await store.getById('categories', id)).toBeNull();
    await expect(store.delete('categories', id)).rejects.toThrow(/not found/);
    await expect(store.update('categories', id, { name: 'x' })).rejects.toThrow(/not found/);
  });

  it('returns numbers, arrays and null with their JavaScript types', async () => {
    const categoryId = newId();
    const id = newId();
    await store.create('categories', categoryId, category('types'));
    const created = await store.create<Row>('products', id, {
      ...product(categoryId, 'types-p'),
      includes: ['Tarjeta, con "comillas"', 'Lazo'],
    });
    expect(created).toMatchObject({
      price: 149.9,
      includes: ['Tarjeta, con "comillas"', 'Lazo'],
      images: [],
      note: null,
    });
  });

  it('maps unique violations to conflicts', async () => {
    const id = newId();
    await store.create('categories', id, category('dup'));
    await expect(store.create('categories', newId(), category('dup'))).rejects.toBeInstanceOf(ConflictError);
    await expect(store.create('categories', id, category('dup-id'))).rejects.toBeInstanceOf(ConflictError);
  });

  it('filters, breaks ties by insertion, paginates and selects', async () => {
    const ids = [newId(), newId(), newId()];
    for (const [index, id] of ids.entries()) {
      await store.create('categories', id, category(`list-${index}`, index === 2 ? 1 : 900_001));
    }
    const slugs = ids.map((_, index) => `${run}-list-${index}`);
    const query = {
      equal: { slug: slugs, is_active: false },
      orderBy: { field: 'display_order', direction: 'asc' as const },
      select: ['slug'],
    };
    const all = await store.listAll<Row>('categories', query);
    expect(all.map((row) => row.id)).toEqual([ids[2], ids[0], ids[1]]);
    expect(Object.keys(all[0]).sort()).toEqual(['createdAt', 'id', 'slug', 'updatedAt']);

    const page = await store.listAll<Row>('categories', { ...query, limit: 1, cursorAfterId: ids[0] });
    expect(page.map((row) => row.id)).toEqual([ids[1]]);
    expect(await store.findOne('categories', { equal: { slug: 'missing' } })).toBeNull();
  });
});

describe('atomic operations', () => {
  it('never repeats a number under concurrency, creating the row once', async () => {
    const id = newId();
    const values = await Promise.all(
      Array.from({ length: 40 }, () => store.increment('counters', id, 'value', 1, {})),
    );
    expect(values.sort((a, b) => a - b)).toEqual(Array.from({ length: 40 }, (_, index) => index + 1));
  });

  it('deletes only expired rows', async () => {
    const [expired, live] = [newId(), newId()];
    await store.create('rate_limits', expired, { count: 1, expires_at: '2000-01-01T00:00:00.000Z' });
    await store.create('rate_limits', live, { count: 1, expires_at: '2999-01-01T00:00:00.000Z' });
    await store.deleteExpired('rate_limits', 'expires_at', '2000-01-02T00:00:00.000Z', 1);
    expect(await store.getById('rate_limits', expired)).toBeNull();
    expect(await store.getById('rate_limits', live)).not.toBeNull();
  });

  it('commits parallel writes and bulk operations together', async () => {
    const ids = [newId(), newId()];
    await store.runInTransaction(async (tx) => {
      await Promise.all(ids.map((id, index) => tx.create('categories', id, category(`tx-${index}`))));
      await tx.bulkUpdate(ids.map((id) => ({ collectionId: 'categories', id, data: { name: 'Lote' } })));
      await tx.bulkDelete([{ collectionId: 'categories', id: ids[1] }]);
    });
    expect((await store.getById<Row>('categories', ids[0]))?.name).toBe('Lote');
    expect(await store.getById('categories', ids[1])).toBeNull();
  });

  it('rolls everything back on failure', async () => {
    const [kept, discarded] = [newId(), newId()];
    await store.create('categories', kept, category('rollback'));
    await expect(
      store.runInTransaction((tx) =>
        Promise.all([
          tx.create('categories', discarded, category('discarded')),
          tx.update('categories', kept, { name: 'Cambiada' }),
          tx.create('categories', newId(), category('rollback')),
        ]),
      ),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(await store.getById('categories', discarded)).toBeNull();
    expect((await store.getById<Row>('categories', kept))?.name).toBe('Prueba');
  });

  it('does not report success when a failed write was swallowed', async () => {
    const id = newId();
    await store.create('categories', id, category('swallowed'));
    await expect(
      store.runInTransaction(async (tx) => {
        await tx.create('categories', id, category('swallowed-2')).catch(() => undefined);
      }),
    ).rejects.toThrow(/not committed/);
  });

  it('protects categories in use and removes relations with their product', async () => {
    const categoryId = newId();
    const productId = newId();
    await store.create('categories', categoryId, category('fk'));
    await store.create('products', productId, product(categoryId, 'fk-p'));
    await store.create('product_images', newId(), {
      product_id: productId,
      url: 'https://example.com/a.webp',
      is_primary: true,
      display_order: 1,
    });
    await expect(store.delete('categories', categoryId)).rejects.toThrow();
    await store.delete('products', productId);
    expect(await store.listAll('product_images', { equal: { product_id: productId } })).toEqual([]);
    await store.delete('categories', categoryId);
  });
});
