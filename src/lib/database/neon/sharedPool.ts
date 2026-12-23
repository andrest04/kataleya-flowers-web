import 'server-only';

import type { Pool } from 'pg';

import { createNeonPool } from './pool';

let sharedPool: Pool | undefined;

export function getNeonPool(connectionString: string): Pool {
  sharedPool ??= createNeonPool(connectionString);
  return sharedPool;
}
