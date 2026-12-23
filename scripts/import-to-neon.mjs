// Copia a Neon los datos de una copia hecha con backup-appwrite.mjs y los compara fila por fila.
// Cambia las URLs de las fotos por las de R2 usando url-map.json. No toca Appwrite.
//
// Uso:
//   node --env-file=.env scripts/import-to-neon.mjs <carpeta-de-la-copia>                     # prueba
//   node --env-file=.env scripts/import-to-neon.mjs <carpeta-de-la-copia> --apply
//   node --env-file=.env scripts/import-to-neon.mjs <carpeta-de-la-copia> --apply --replace   # vacía antes
//
// La prueba copia y compara todo dentro de una transacción y luego la deshace. Necesita
// DATABASE_URL_UNPOOLED y las tablas de migrate-neon.mjs. No muestra datos personales.

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { NEON_TABLE_NAMES, NEON_TABLES } from '../src/lib/database/neon/schema.ts';
import { connectDirect, fail, inTransaction } from './lib/neon-client.mjs';

const SKIPPED = ['rate_limits'];
const STORED_URL = /\/storage\/buckets\/[A-Za-z0-9._-]+\/files\//;

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const replace = args.includes('--replace');
const [backup] = args.filter((arg) => !arg.startsWith('--'));
if (!backup) fail('Indica la carpeta de la copia');

const readJson = async (name) => JSON.parse(await readFile(path.join(backup, name), 'utf8'));
const manifest = await readJson('manifest.json');
if (manifest.problems.length > 0) fail('La copia está incompleta: haz una nueva antes de seguir');
const { urls } = await readJson('url-map.json').catch(() => fail('Falta url-map.json: antes copia las fotos a R2'));

const unknown = Object.keys(manifest.tables).filter((name) => !NEON_TABLE_NAMES.includes(name));
const absent = NEON_TABLE_NAMES.filter((name) => !manifest.tables[name]);
if (unknown.length + absent.length > 0) fail(`Las tablas no coinciden: ${[...unknown, ...absent].join(', ')}`);

function withR2Urls(value, table) {
  if (Array.isArray(value)) return value.map((item) => withR2Urls(item, table));
  if (typeof value !== 'string' || !STORED_URL.test(value)) return value;
  if (!urls[value]) throw new Error(`${table}: hay una foto que no está en url-map.json`);
  return urls[value];
}

async function readTable(table) {
  const text = await readFile(path.join(backup, 'tables', `${table}.json`));
  if (createHash('sha256').update(text).digest('hex') !== manifest.tables[table].sha256) {
    throw new Error(`${table} no coincide con el manifiesto`);
  }
  return JSON.parse(text.toString('utf8')).map((source) => {
    const extra = Object.keys(source).filter((key) => !key.startsWith('$') && !NEON_TABLES[table].includes(key));
    if (extra.length > 0) throw new Error(`${table}: columnas sin destino: ${extra.join(', ')}`);
    const row = {
      id: source.$id,
      sequence: source.$sequence,
      created_at: source.$createdAt,
      updated_at: source.$updatedAt,
    };
    for (const column of NEON_TABLES[table]) row[column] = withR2Urls(source[column] ?? null, table);
    return row;
  });
}

function comparable(value) {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+(\+00:00|Z)$/.test(value)) return new Date(value).toISOString();
  return value;
}

function sameValue(expected, actual) {
  return JSON.stringify(comparable(expected)) === JSON.stringify(comparable(actual));
}

async function insertRows(client, table, rows) {
  for (const row of rows) {
    const entries = Object.entries(row).filter(([, value]) => value !== null);
    await client.query(
      `INSERT INTO ${table} (${entries.map(([name]) => name).join(', ')}) VALUES (${entries.map((_, index) => `$${index + 1}`).join(', ')})`,
      entries.map(([, value]) => value),
    );
  }
  await client.query(
    `SELECT setval(pg_get_serial_sequence($1, 'sequence'), COALESCE(MAX(sequence), 1), MAX(sequence) IS NOT NULL) FROM ${table}`,
    [table],
  );
}

async function compareRows(client, table, rows) {
  const stored = await client.query(`SELECT * FROM ${table}`);
  if (stored.rows.length !== rows.length) throw new Error(`${table}: ${stored.rows.length} filas de ${rows.length}`);
  const byId = new Map(stored.rows.map((row) => [row.id, row]));
  for (const expected of rows) {
    const actual = byId.get(expected.id);
    const different = Object.keys(expected).filter((column) => !actual || !sameValue(expected[column], actual[column]));
    if (different.length > 0) throw new Error(`${table}: una fila no coincide en ${different.join(', ')}`);
  }
}

class DryRun extends Error {}

const client = await connectDirect();
try {
  const tables = NEON_TABLE_NAMES.filter((name) => !SKIPPED.includes(name));
  const data = await Promise.all(tables.map(async (table) => ({ table, rows: await readTable(table) })));

  await inTransaction(client, async () => {
    if (replace) {
      await client.query(`TRUNCATE ${tables.join(', ')}`);
    } else {
      for (const table of tables) {
        const { rows } = await client.query(`SELECT EXISTS (SELECT 1 FROM ${table}) AS used`);
        if (rows[0].used) throw new Error(`${table} ya tiene datos. Usa --replace solo si quieres vaciarla`);
      }
    }
    for (const { rows, table } of data) await insertRows(client, table, rows);
    for (const { rows, table } of data) await compareRows(client, table, rows);
    if (!apply) throw new DryRun();
  }).catch((error) => {
    if (!(error instanceof DryRun)) throw error;
  });

  for (const { rows, table } of data) console.log(`${table}: ${rows.length} filas iguales`);
  console.log(`${SKIPPED.join(', ')}: no se copia, es temporal`);
  console.log(apply ? '\nDatos copiados y verificados' : '\nPrueba correcta: no se guardó nada (agrega --apply)');
} catch (error) {
  console.error(`No se copió nada: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
