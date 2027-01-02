import { describe, expect, it } from 'bun:test';

import { readDatabaseUrl } from './connection';

const DATABASE_URL = 'postgresql://user:pass@host.example/db';

describe('readDatabaseUrl', () => {
  it.each([{ DATABASE_URL }, { DATABASE_URL, DATA_PROVIDER: 'neon' }, { DATABASE_URL, DATA_PROVIDER: 'other' }])(
    'needs only DATABASE_URL (%o)',
    (env) => {
      expect(readDatabaseUrl(env)).toBe(DATABASE_URL);
    },
  );

  it('always verifies the server certificate', () => {
    expect(readDatabaseUrl({ DATABASE_URL: `${DATABASE_URL}?sslmode=require` })).toBe(
      `${DATABASE_URL}?sslmode=verify-full`,
    );
  });

  it.each([{}, { DATABASE_URL: ' ' }])('fails without a connection string (%o)', (env) => {
    expect(() => readDatabaseUrl(env)).toThrow('DATABASE_URL is required.');
  });

  it('never includes the connection string in errors', () => {
    expect(() => readDatabaseUrl({ DATABASE_URL: 'secret-value' })).toThrow(
      /^DATABASE_URL must be a Postgres connection string\.$/,
    );
  });
});
