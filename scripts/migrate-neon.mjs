// Aplica en orden los archivos de database/migrations que falten en la base de Neon.
// Todo va en una sola transacción: si algo falla, no queda nada a medias.
//
// Uso:
//   bun --env-file=.env scripts/migrate-neon.mjs           # solo muestra qué falta
//   bun --env-file=.env scripts/migrate-neon.mjs --apply   # aplica
//
// Necesita DATABASE_URL_UNPOOLED (conexión directa). Un archivo ya aplicado no se edita:
// se agrega uno nuevo con el número siguiente.

import { connectDirect, inTransaction } from './lib/neon-client.mjs';

const DIRECTORY = `${import.meta.dir}/../database/migrations`;
const LOCK_KEY = 7_254_011;
const apply = process.argv.includes('--apply');

const names = (await Array.fromAsync(new Bun.Glob('*.sql').scan(DIRECTORY))).filter((name) => /^\d{4}_[a-z0-9_]+\.sql$/.test(name)).sort();
const migrations = await Promise.all(
  names.map(async (name) => {
    const sql = (await Bun.file(`${DIRECTORY}/${name}`).text()).replaceAll('\r\n', '\n');
    return { name, sql, checksum: Bun.SHA256.hash(sql, 'hex') };
  }),
);

async function readApplied(client) {
  const { rows } = await client.query("SELECT to_regclass('public.schema_migrations') IS NOT NULL AS found");
  if (!rows[0].found) return new Map();
  const applied = await client.query('SELECT name, checksum FROM schema_migrations');
  return new Map(applied.rows.map(({ name, checksum }) => [name, checksum]));
}

function pendingAfter(applied) {
  for (const { name, checksum } of migrations) {
    if (applied.has(name) && applied.get(name) !== checksum) throw new Error(`${name} cambió después de aplicarse`);
  }
  return migrations.filter(({ name }) => !applied.has(name));
}

const client = await connectDirect();
try {
  if (!apply) {
    const pending = pendingAfter(await readApplied(client));
    console.log(pending.length > 0 ? `Por aplicar:\n${pending.map(({ name }) => `  ${name}`).join('\n')}` : 'Nada por aplicar');
  } else {
    const done = await inTransaction(client, async () => {
      await client.query('SELECT pg_advisory_xact_lock($1)', [LOCK_KEY]);
      await client.query(
        'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())',
      );
      const pending = pendingAfter(await readApplied(client));
      for (const { checksum, name, sql } of pending) {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [name, checksum]);
      }
      return pending;
    });
    console.log(done.length > 0 ? `Aplicadas: ${done.map(({ name }) => name).join(', ')}` : 'Nada por aplicar');
  }
} catch (error) {
  console.error(`No se aplicó nada: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
