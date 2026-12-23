import { describe, expect, it } from 'vitest';

import { readDataProvider } from './dataProvider';

const DATABASE_URL = 'postgresql://user:pass@host.example/db';

describe('readDataProvider', () => {
  it.each([{}, { DATABASE_URL }, { DATA_PROVIDER: '' }, { DATA_PROVIDER: 'appwrite', DATABASE_URL }])(
    'uses Appwrite unless Neon is requested (%o)',
    (env) => {
      expect(readDataProvider(env)).toEqual({ name: 'appwrite' });
    },
  );

  it('uses Neon when requested', () => {
    expect(readDataProvider({ DATA_PROVIDER: 'neon', DATABASE_URL })).toEqual({
      name: 'neon',
      connectionString: DATABASE_URL,
    });
  });

  it('always verifies the server certificate', () => {
    const provider = readDataProvider({ DATA_PROVIDER: 'neon', DATABASE_URL: `${DATABASE_URL}?sslmode=require` });
    expect(provider).toMatchObject({ connectionString: `${DATABASE_URL}?sslmode=verify-full` });
  });

  it('fails when Neon has no connection string', () => {
    expect(() => readDataProvider({ DATA_PROVIDER: 'neon' })).toThrow(/DATABASE_URL/);
  });

  it('fails for an unknown provider', () => {
    expect(() => readDataProvider({ DATA_PROVIDER: 'mysql', DATABASE_URL })).toThrow(/DATA_PROVIDER/);
  });

  it('never includes the connection string in errors', () => {
    expect(() => readDataProvider({ DATA_PROVIDER: 'neon', DATABASE_URL: 'secret-value' })).toThrow(
      /^DATABASE_URL must be a Postgres connection string\.$/,
    );
  });
});
