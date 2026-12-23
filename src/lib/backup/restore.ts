import { BackupError } from './errors.ts';
import {
  EXCLUDED_TABLES,
  listPublicTables,
  MIGRATIONS_TABLE,
  type QueryClient,
  quoteIdentifier,
  readMigrations,
  readTableRows,
  selectRows,
  type Snapshot,
} from './snapshot.ts';

const ROWS_PER_INSERT = 200;

async function assertSameShape(client: QueryClient, snapshot: Snapshot): Promise<void> {
  const present = (await listPublicTables(client)).filter(
    (name) => name !== MIGRATIONS_TABLE && !EXCLUDED_TABLES.includes(name),
  );
  const expected = Object.keys(snapshot.tables).sort();
  if (JSON.stringify(present.sort()) !== JSON.stringify(expected)) {
    throw new BackupError('RESTORE', 'Las tablas de destino no son las del respaldo. Antes aplica las mismas migraciones.');
  }
  if (JSON.stringify(await readMigrations(client)) !== JSON.stringify(snapshot.migrations)) {
    throw new BackupError('RESTORE', 'Las migraciones de destino no son las del respaldo.');
  }
}

async function assertEmpty(client: QueryClient, tables: readonly string[]): Promise<void> {
  for (const table of tables) {
    const [{ used }] = await selectRows<{ used: boolean }>(
      client,
      `SELECT EXISTS (SELECT 1 FROM public.${quoteIdentifier(table)}) AS used`,
    );
    if (used) throw new BackupError('RESTORE', `El destino no está vacío: ${table} ya tiene filas.`);
  }
}

async function parentsFirst(client: QueryClient, tables: readonly string[]): Promise<string[]> {
  const links = await selectRows<{ child: string; parent: string }>(
    client,
    `SELECT child.relname AS child, parent.relname AS parent FROM pg_constraint link
     JOIN pg_class child ON child.oid = link.conrelid JOIN pg_class parent ON parent.oid = link.confrelid
     WHERE link.contype = 'f' AND link.conrelid <> link.confrelid`,
  );
  const ordered: string[] = [];
  const pending = new Set(tables);
  while (pending.size > 0) {
    const ready = [...pending].filter((table) => !links.some((link) => link.child === table && pending.has(link.parent)));
    if (ready.length === 0) throw new BackupError('RESTORE', 'Las tablas dependen unas de otras en círculo.');
    for (const table of ready) {
      ordered.push(table);
      pending.delete(table);
    }
  }
  return ordered;
}

async function insertRows(client: QueryClient, table: string, rows: readonly string[]): Promise<void> {
  const target = `public.${quoteIdentifier(table)}`;
  for (let start = 0; start < rows.length; start += ROWS_PER_INSERT) {
    await client.query(
      `INSERT INTO ${target} OVERRIDING SYSTEM VALUE SELECT * FROM jsonb_populate_recordset(NULL::${target}, $1::jsonb)`,
      [`[${rows.slice(start, start + ROWS_PER_INSERT).join(',')}]`],
    );
  }
}

async function advanceSequences(client: QueryClient, table: string): Promise<void> {
  const columns = await selectRows<{ name: string }>(
    client,
    `SELECT column_name AS name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND is_identity = 'YES'`,
    [table],
  );
  for (const { name } of columns) {
    const column = quoteIdentifier(name);
    await client.query(
      `SELECT setval(pg_get_serial_sequence($1, $2), COALESCE(MAX(${column}), 1), MAX(${column}) IS NOT NULL)
       FROM public.${quoteIdentifier(table)}`,
      [`public.${quoteIdentifier(table)}`, name],
    );
  }
}

export async function restoreSnapshot(client: QueryClient, snapshot: Snapshot): Promise<void> {
  await client.query("SET LOCAL TIME ZONE 'UTC'");
  await assertSameShape(client, snapshot);
  const tables = Object.keys(snapshot.tables);
  await assertEmpty(client, tables);
  for (const table of await parentsFirst(client, tables)) {
    await insertRows(client, table, snapshot.tables[table]);
    await advanceSequences(client, table);
  }
  for (const table of tables) {
    const restored = await readTableRows(client, table);
    if (JSON.stringify(restored) !== JSON.stringify([...snapshot.tables[table]].sort())) {
      throw new BackupError('RESTORE', `Las filas restauradas de ${table} no son iguales a las del respaldo.`);
    }
  }
}
