import { describe, expect, it } from 'bun:test';

import {
  buildDelete,
  buildDeleteExpired,
  buildIncrement,
  buildInsert,
  buildSelect,
  buildSelectById,
  buildUpdate,
} from './queries';

describe('buildSelect', () => {
  it('orders by insertion when no order is requested and never exposes the sequence', () => {
    const { text, values } = buildSelect('counters');
    expect(text).toBe('SELECT id, created_at, updated_at, value FROM counters ORDER BY sequence ASC');
    expect(values).toEqual([]);
  });

  it('parameterizes filters and breaks ties by insertion order', () => {
    const { text, values } = buildSelect('products', {
      equal: { is_active: true, category_id: ['a', 'b'] },
      orderBy: { field: 'display_order', direction: 'desc' },
      select: ['price'],
      limit: 5,
    });
    expect(text).toBe(
      'SELECT id, created_at, updated_at, price FROM products ' +
        'WHERE is_active = $1 AND category_id = ANY($2) ORDER BY display_order DESC, sequence ASC LIMIT $3',
    );
    expect(values).toEqual([true, ['a', 'b'], 5]);
  });

  it('continues after the cursor in the requested order', () => {
    const { text, values } = buildSelect('products', {
      orderBy: { field: 'display_order', direction: 'asc' },
      cursorAfterId: 'p1',
      select: ['name'],
    });
    expect(text).toContain(
      '(display_order > (SELECT display_order FROM products WHERE id = $1) OR ' +
        '(display_order = (SELECT display_order FROM products WHERE id = $1) AND ' +
        'sequence > (SELECT sequence FROM products WHERE id = $1)))',
    );
    expect(values).toEqual(['p1']);
  });

  it('continues after the cursor in insertion order', () => {
    expect(buildSelect('counters', { cursorAfterId: 'c1' }).text).toContain(
      'WHERE sequence > (SELECT sequence FROM counters WHERE id = $1)',
    );
  });

  it.each(['pg_user', 'products; DROP TABLE products', 'constructor', '__proto__'])(
    'rejects the unknown table %s',
    (table) => {
      expect(() => buildSelect(table)).toThrow(/unknown table/i);
    },
  );

  it.each(['1=1 OR name', 'sequence', 'toString'])('rejects the unknown column %s', (column) => {
    expect(() => buildSelect('products', { equal: { [column]: 'x' } })).toThrow(/unknown column/i);
    expect(() => buildSelect('products', { select: [column] })).toThrow(/unknown column/i);
    expect(() => buildSelect('products', { orderBy: { field: column, direction: 'asc' } })).toThrow(/unknown column/i);
  });

  it('rejects an unknown sort direction', () => {
    const direction = 'asc; DROP TABLE products' as 'asc';
    expect(buildSelect('products', { orderBy: { field: 'name', direction } }).text).not.toContain('DROP');
  });
});

describe('writes', () => {
  it('selects one row by id', () => {
    expect(buildSelectById('counters', 'c1')).toEqual({
      text: 'SELECT id, created_at, updated_at, value FROM counters WHERE id = $1',
      values: ['c1'],
    });
  });

  it('inserts defined values only', () => {
    expect(buildInsert('colors', 'c1', { name: 'rojo', label: undefined, hex: null })).toEqual({
      text:
        'INSERT INTO colors (id, name, hex) VALUES ($1, $2, $3) ' +
        'RETURNING id, created_at, updated_at, name, label, hex, display_order',
      values: ['c1', 'rojo', null],
    });
  });

  it('updates the given columns and the update time', () => {
    const { text, values } = buildUpdate('counters', 'c1', { value: 3 });
    expect(text).toBe(
      'UPDATE counters SET value = $2, updated_at = now() WHERE id = $1 RETURNING id, created_at, updated_at, value',
    );
    expect(values).toEqual(['c1', 3]);
  });

  it('rejects unknown columns in writes', () => {
    expect(() => buildInsert('colors', 'c1', { 'name) --': 'x' })).toThrow(/unknown column/i);
    expect(() => buildUpdate('colors', 'c1', { id: 'other' })).toThrow(/unknown column/i);
  });

  it('deletes by id', () => {
    expect(buildDelete('colors', ['a', 'b'])).toEqual({
      text: 'DELETE FROM colors WHERE id = ANY($1)',
      values: [['a', 'b']],
    });
  });

  it('increments atomically, creating the row when missing', () => {
    const { text, values } = buildIncrement('rate_limits', 'r1', 'count', 1, { expires_at: 'soon' });
    expect(text).toBe(
      'INSERT INTO rate_limits (id, count, expires_at) VALUES ($1, $2, $3) ' +
        'ON CONFLICT (id) DO UPDATE SET count = rate_limits.count + EXCLUDED.count, updated_at = now() ' +
        'RETURNING count AS value',
    );
    expect(values).toEqual(['r1', 1, 'soon']);
  });

  it('deletes a bounded number of expired rows', () => {
    const { text, values } = buildDeleteExpired('rate_limits', 'expires_at', 'now', 100);
    expect(text).toBe(
      'DELETE FROM rate_limits WHERE id IN (SELECT id FROM rate_limits WHERE expires_at < $1 ' +
        'ORDER BY expires_at ASC LIMIT $2 FOR UPDATE SKIP LOCKED)',
    );
    expect(values).toEqual(['now', 100]);
  });
});
