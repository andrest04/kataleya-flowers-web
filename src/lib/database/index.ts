import 'server-only';

import { appwriteDocumentStore } from './appwriteProvider';
import { readDataProvider } from './dataProvider';
import { createNeonPool } from './neon/pool';
import { createNeonDocumentStore } from './neon/provider';
import type { DocumentStore } from './types';

function selectDocumentStore(): DocumentStore {
  const provider = readDataProvider(process.env);
  return provider.name === 'neon'
    ? createNeonDocumentStore(createNeonPool(provider.connectionString))
    : appwriteDocumentStore;
}

export const documentStore: DocumentStore = selectDocumentStore();

export { ConflictError, isConflictError } from './errors';
export type {
  BulkUpdateOperation,
  DocumentRecord,
  DocumentStore,
  QuerySpec,
  TransactionHandle,
} from './types';
export { chunkIds } from './types';
