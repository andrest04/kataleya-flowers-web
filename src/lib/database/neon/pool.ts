import 'server-only';

import { attachDatabasePool } from '@vercel/functions';
import { Pool, type PoolConfig, types } from 'pg';

const MAX_CONNECTIONS = 10;
const CONNECTION_TIMEOUT_MS = 10_000;
const IDLE_TIMEOUT_MS = 5_000;

const parseNumeric = (value: string) => Number(value);

const getTypeParser: typeof types.getTypeParser = (oid: number, format?: 'text' | 'binary') =>
  oid === (types.builtins.NUMERIC as number) ? parseNumeric : types.getTypeParser(oid, format as 'text');

export function createNeonPool(connectionString: string): Pool {
  const config: PoolConfig = {
    connectionString,
    max: MAX_CONNECTIONS,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    idleTimeoutMillis: IDLE_TIMEOUT_MS,
    types: { getTypeParser },
  };
  const pool = new Pool(config);
  pool.on('error', (error) => {
    console.error('[database] idle connection closed', error.message);
  });
  attachDatabasePool(pool);
  return pool;
}
