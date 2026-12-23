import 'server-only';

import { DatabaseError, type Pool } from 'pg';

import { ConflictError } from '../errors';
import type {
  BulkDeleteOperation,
  BulkUpdateOperation,
  DocumentRecord,
  DocumentStore,
  QuerySpec,
  TransactionHandle,
} from '../types';
import {
  buildDelete,
  buildDeleteExpired,
  buildIncrement,
  buildInsert,
  buildSelect,
  buildSelectById,
  buildUpdate,
  type SqlQuery,
} from './queries';
import { type NeonRow, toDocumentRecord } from './records';

const UNIQUE_VIOLATION = '23505';

interface QueryResult {
  rows: NeonRow[];
  rowCount: number | null;
}

type RunQuery = (query: SqlQuery) => Promise<QueryResult>;

interface Writer {
  create: TransactionHandle['create'];
  update: TransactionHandle['update'];
  remove(collectionId: string, ids: string[]): Promise<void>;
}

function mapWriteError(error: unknown): unknown {
  return error instanceof DatabaseError && error.code === UNIQUE_VIOLATION ? new ConflictError() : error;
}

function createWriter(run: RunQuery): Writer {
  async function write(query: SqlQuery): Promise<QueryResult> {
    try {
      return await run(query);
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  return {
    async create<T extends DocumentRecord>(collectionId: string, id: string, data: Record<string, unknown>) {
      const { rows } = await write(buildInsert(collectionId, id, data));
      return toDocumentRecord<T>(rows[0]);
    },
    async update<T extends DocumentRecord>(collectionId: string, id: string, data: Record<string, unknown>) {
      const { rows } = await write(buildUpdate(collectionId, id, data));
      if (rows.length === 0) throw new Error(`[database] document not found: ${collectionId}/${id}`);
      return toDocumentRecord<T>(rows[0]);
    },
    async remove(collectionId: string, ids: string[]) {
      const uniqueIds = [...new Set(ids)];
      const { rowCount } = await write(buildDelete(collectionId, uniqueIds));
      if (rowCount !== uniqueIds.length) {
        throw new Error(`[database] document not found while deleting from ${collectionId}`);
      }
    },
  };
}

function groupIdsByCollection(ops: BulkDeleteOperation[]): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const { collectionId, id } of ops) {
    groups.set(collectionId, [...(groups.get(collectionId) ?? []), id]);
  }
  return groups;
}

function createTransactionHandle(run: RunQuery): TransactionHandle {
  const writer = createWriter(run);
  return {
    create: writer.create,
    update: writer.update,
    delete: (collectionId, id) => writer.remove(collectionId, [id]),
    async bulkUpdate(ops: BulkUpdateOperation[]) {
      for (const { collectionId, data, id } of ops) await writer.update(collectionId, id, data);
    },
    async bulkDelete(ops: BulkDeleteOperation[]) {
      for (const [collectionId, ids] of groupIdsByCollection(ops)) await writer.remove(collectionId, ids);
    },
  };
}

function inSequence(run: RunQuery): { run: RunQuery; settled(): Promise<unknown> } {
  let last: Promise<unknown> = Promise.resolve();
  return {
    run(query) {
      const next = last.then(() => run(query));
      last = next.catch(() => undefined);
      return next;
    },
    settled: () => last,
  };
}

export function createNeonDocumentStore(pool: Pool): DocumentStore {
  const run: RunQuery = ({ text, values }) => pool.query<NeonRow>(text, values);
  const writer = createWriter(run);

  return {
    async listAll<T extends DocumentRecord>(collectionId: string, query?: QuerySpec) {
      const { rows } = await run(buildSelect(collectionId, query));
      return rows.map((row) => toDocumentRecord<T>(row));
    },
    async findOne<T extends DocumentRecord>(collectionId: string, query: QuerySpec) {
      const { rows } = await run(buildSelect(collectionId, { ...query, limit: 1 }));
      return rows[0] ? toDocumentRecord<T>(rows[0]) : null;
    },
    async getById<T extends DocumentRecord>(collectionId: string, id: string) {
      const { rows } = await run(buildSelectById(collectionId, id));
      return rows[0] ? toDocumentRecord<T>(rows[0]) : null;
    },
    create: writer.create,
    update: writer.update,
    delete: (collectionId, id) => writer.remove(collectionId, [id]),
    async increment(collectionId, id, attribute, by, createData) {
      const { rows } = await run(buildIncrement(collectionId, id, attribute, by, createData));
      return Number(rows[0].value);
    },
    async deleteExpired(collectionId, field, before, limit) {
      await run(buildDeleteExpired(collectionId, field, before, limit));
    },
    async runInTransaction<T>(work: (tx: TransactionHandle) => Promise<T>) {
      const client = await pool.connect();
      const queue = inSequence(({ text, values }) => client.query<NeonRow>(text, values));
      let broken: Error | undefined;
      try {
        await client.query('BEGIN');
        const result = await work(createTransactionHandle(queue.run));
        await queue.settled();
        const { command } = await client.query('COMMIT');
        if (command !== 'COMMIT') throw new Error('[database] transaction was not committed');
        return result;
      } catch (error) {
        await queue.settled();
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          broken = rollbackError instanceof Error ? rollbackError : new Error('rollback failed');
          console.error('[database] failed to roll back transaction', broken.message);
        }
        throw error;
      } finally {
        client.release(broken);
      }
    },
  };
}
