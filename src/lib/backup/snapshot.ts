import { gunzipSync, gzipSync } from 'node:zlib';

import { z } from 'zod';

import { BackupError } from './errors.ts';
import { BACKUP_FORMAT } from './format.ts';

export const EXCLUDED_TABLES: readonly string[] = ['rate_limits', 'auth_sessions', 'auth_verifications'];
export const MIGRATIONS_TABLE = 'schema_migrations';

const snapshotSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  migrations: z.array(z.object({ name: z.string(), checksum: z.string() })),
  tables: z.record(z.string(), z.array(z.string())),
});

export type Snapshot = Pick<z.infer<typeof snapshotSchema>, 'migrations' | 'tables'>;

export interface QueryClient {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
}

export async function selectRows<T>(client: QueryClient, text: string, values?: unknown[]): Promise<T[]> {
  const { rows } = await client.query(text, values);
  return rows as T[];
}

export function quoteIdentifier(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

export async function listPublicTables(client: QueryClient): Promise<string[]> {
  const tables = await selectRows<{ schema: string; name: string }>(
    client,
    `SELECT schemaname AS schema, tablename AS name FROM pg_tables
     WHERE schemaname <> 'information_schema' AND schemaname NOT LIKE 'pg\\_%' ORDER BY tablename`,
  );
  const unexpected = tables.find(({ schema }) => schema !== 'public');
  if (unexpected) throw new BackupError('DATABASE_SHAPE', 'Hay tablas fuera del esquema public.');
  return tables.map(({ name }) => name);
}

export async function readTableRows(client: QueryClient, table: string): Promise<string[]> {
  const rows = await selectRows<{ row: string }>(
    client,
    `SELECT to_jsonb(source)::text AS row FROM public.${quoteIdentifier(table)} AS source`,
  );
  return rows.map(({ row }) => row).sort();
}

export async function readMigrations(client: QueryClient): Promise<Snapshot['migrations']> {
  return selectRows(client, `SELECT name, checksum FROM public.${MIGRATIONS_TABLE} ORDER BY name`);
}

export async function readSnapshot(client: QueryClient): Promise<Snapshot> {
  await client.query("SET LOCAL TIME ZONE 'UTC'");
  const names = await listPublicTables(client);
  if (!names.includes(MIGRATIONS_TABLE)) {
    throw new BackupError('DATABASE_SHAPE', 'La base no tiene la tabla de migraciones.');
  }
  const tables: Snapshot['tables'] = {};
  for (const name of names) {
    if (name === MIGRATIONS_TABLE || EXCLUDED_TABLES.includes(name)) continue;
    tables[name] = await readTableRows(client, name);
  }
  return { migrations: await readMigrations(client), tables };
}

export function packSnapshot(snapshot: Snapshot): Uint8Array {
  return gzipSync(JSON.stringify({ format: BACKUP_FORMAT, ...snapshot }));
}

export function unpackSnapshot(content: Uint8Array): Snapshot {
  try {
    const { migrations, tables } = snapshotSchema.parse(JSON.parse(gunzipSync(content).toString('utf8')));
    return { migrations, tables };
  } catch {
    throw new BackupError('CORRUPT', 'Los datos del respaldo no son válidos.');
  }
}

export function countRows(tables: Snapshot['tables']): Record<string, number> {
  return Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, rows.length]));
}
