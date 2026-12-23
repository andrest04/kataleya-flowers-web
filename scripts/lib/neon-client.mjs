import { Client, types } from 'pg';

import { withVerifiedTls } from '../../src/lib/database/neon/connection.ts';

const NUMERIC_OID = 1700;

export function fail(message) {
  console.error(message);
  process.exit(1);
}

export async function connectDirect() {
  const connectionString = process.env.DATABASE_URL_UNPOOLED;
  if (!connectionString) fail('Falta DATABASE_URL_UNPOOLED: la conexión directa de Neon, sin -pooler');
  let host;
  try {
    host = new URL(connectionString).hostname;
  } catch {
    fail('DATABASE_URL_UNPOOLED no es una dirección de Postgres válida');
  }
  if (host.includes('-pooler')) fail('DATABASE_URL_UNPOOLED debe ser la conexión directa, sin -pooler');

  const client = new Client({
    connectionString: withVerifiedTls(connectionString),
    types: { getTypeParser: (oid, format) => (oid === NUMERIC_OID ? Number : types.getTypeParser(oid, format)) },
  });
  await client.connect();
  return client;
}

export async function inTransaction(client, work) {
  await client.query('BEGIN');
  try {
    const result = await work();
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
