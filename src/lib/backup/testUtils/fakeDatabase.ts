import type { QueryClient } from '../snapshot';

export interface FakeDatabase extends QueryClient {
  tables: Record<string, string[]>;
  schema: string;
  lockIsFree: boolean;
  queries: string[];
}

export function createFakeDatabase(tables: Record<string, string[]>): FakeDatabase {
  const database: FakeDatabase = {
    tables,
    schema: 'public',
    lockIsFree: true,
    queries: [],
    query(text) {
      database.queries.push(text);
      const answer = (rows: unknown[]) => Promise.resolve({ rows });
      if (text.includes('pg_try_advisory')) return answer([{ acquired: database.lockIsFree }]);
      if (text.includes('FROM pg_tables')) {
        return answer(['schema_migrations', ...Object.keys(database.tables)].map((name) => ({ schema: database.schema, name })));
      }
      if (text.includes('FROM public.schema_migrations')) return answer([{ name: '0001_initial.sql', checksum: 'abc' }]);
      const table = /to_jsonb\(source\).*FROM public\."(\w+)"/.exec(text)?.[1];
      return answer(table ? database.tables[table].map((row) => ({ row })) : []);
    },
  };
  return database;
}
