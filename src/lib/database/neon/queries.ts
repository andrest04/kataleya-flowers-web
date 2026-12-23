import type { QuerySpec } from '../types';
import { NEON_TABLES, type NeonTable } from './schema';

export interface SqlQuery {
  text: string;
  values: unknown[];
}

const RECORD_COLUMNS = ['id', 'created_at', 'updated_at'];

function requireTable(name: string): NeonTable {
  if (!Object.hasOwn(NEON_TABLES, name)) throw new Error(`Unknown table: ${name}`);
  return name as NeonTable;
}

function requireColumn(table: NeonTable, name: string): string {
  const columns: readonly string[] = NEON_TABLES[table];
  if (!columns.includes(name)) throw new Error(`Unknown column in ${table}: ${name}`);
  return name;
}

function selectedColumns(table: NeonTable, select?: string[]): string {
  const columns = select?.length ? select.map((name) => requireColumn(table, name)) : NEON_TABLES[table];
  return [...RECORD_COLUMNS, ...columns].join(', ');
}

function definedEntries(table: NeonTable, data: Record<string, unknown>): [string, unknown][] {
  return Object.entries(data)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => [requireColumn(table, name), value]);
}

function placeholders(count: number): string {
  return Array.from({ length: count }, (_, index) => `$${index + 1}`).join(', ');
}

export function buildSelect(tableName: string, query: QuerySpec = {}): SqlQuery {
  const table = requireTable(tableName);
  const values: unknown[] = [];
  const bind = (value: unknown) => `$${values.push(value)}`;

  const conditions = Object.entries(query.equal ?? {}).map(([name, value]) => {
    const column = requireColumn(table, name);
    return Array.isArray(value) ? `${column} = ANY(${bind(value)})` : `${column} = ${bind(value)}`;
  });

  const field = query.orderBy && requireColumn(table, query.orderBy.field);
  const descending = query.orderBy?.direction === 'desc';

  if (query.cursorAfterId) {
    const cursor = bind(query.cursorAfterId);
    const cursorValue = (column: string) => `(SELECT ${column} FROM ${table} WHERE id = ${cursor})`;
    const afterSequence = `sequence > ${cursorValue('sequence')}`;
    conditions.push(
      field
        ? `(${field} ${descending ? '<' : '>'} ${cursorValue(field)} OR ` +
            `(${field} = ${cursorValue(field)} AND ${afterSequence}))`
        : afterSequence,
    );
  }

  const where = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  const order = field ? `${field} ${descending ? 'DESC' : 'ASC'}, sequence ASC` : 'sequence ASC';
  const limit = query.limit === undefined ? '' : ` LIMIT ${bind(query.limit)}`;
  return {
    text: `SELECT ${selectedColumns(table, query.select)} FROM ${table}${where} ORDER BY ${order}${limit}`,
    values,
  };
}

export function buildSelectById(tableName: string, id: string): SqlQuery {
  const table = requireTable(tableName);
  return { text: `SELECT ${selectedColumns(table)} FROM ${table} WHERE id = $1`, values: [id] };
}

export function buildInsert(tableName: string, id: string, data: Record<string, unknown>): SqlQuery {
  const table = requireTable(tableName);
  const entries = definedEntries(table, data);
  const columns = ['id', ...entries.map(([name]) => name)];
  return {
    text:
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders(columns.length)}) ` +
      `RETURNING ${selectedColumns(table)}`,
    values: [id, ...entries.map(([, value]) => value)],
  };
}

export function buildUpdate(tableName: string, id: string, data: Record<string, unknown>): SqlQuery {
  const table = requireTable(tableName);
  const entries = definedEntries(table, data);
  const assignments = [...entries.map(([name], index) => `${name} = $${index + 2}`), 'updated_at = now()'];
  return {
    text: `UPDATE ${table} SET ${assignments.join(', ')} WHERE id = $1 RETURNING ${selectedColumns(table)}`,
    values: [id, ...entries.map(([, value]) => value)],
  };
}

export function buildDelete(tableName: string, ids: string[]): SqlQuery {
  return { text: `DELETE FROM ${requireTable(tableName)} WHERE id = ANY($1)`, values: [ids] };
}

export function buildIncrement(
  tableName: string,
  id: string,
  attribute: string,
  by: number,
  createData: Record<string, unknown>,
): SqlQuery {
  const table = requireTable(tableName);
  const column = requireColumn(table, attribute);
  const entries = definedEntries(table, createData).filter(([name]) => name !== column);
  const columns = ['id', column, ...entries.map(([name]) => name)];
  return {
    text:
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders(columns.length)}) ` +
      `ON CONFLICT (id) DO UPDATE SET ${column} = ${table}.${column} + EXCLUDED.${column}, updated_at = now() ` +
      `RETURNING ${column} AS value`,
    values: [id, by, ...entries.map(([, value]) => value)],
  };
}

export function buildDeleteExpired(tableName: string, field: string, before: string, limit: number): SqlQuery {
  const table = requireTable(tableName);
  const column = requireColumn(table, field);
  return {
    text:
      `DELETE FROM ${table} WHERE id IN (SELECT id FROM ${table} WHERE ${column} < $1 ` +
      `ORDER BY ${column} ASC LIMIT $2 FOR UPDATE SKIP LOCKED)`,
    values: [before, limit],
  };
}
