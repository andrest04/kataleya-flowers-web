import 'server-only';

import { readDatabaseUrl } from './neon/connection';
import { createNeonDocumentStore } from './neon/provider';
import { getNeonPool } from './neon/sharedPool';
import type { DocumentStore } from './types';

export const documentStore: DocumentStore = createNeonDocumentStore(getNeonPool(readDatabaseUrl(process.env)));

export { ConflictError, isConflictError } from './errors';
export type {
  BulkUpdateOperation,
  DocumentRecord,
  DocumentStore,
  QuerySpec,
  TransactionHandle,
} from './types';
export { chunkIds } from './types';
