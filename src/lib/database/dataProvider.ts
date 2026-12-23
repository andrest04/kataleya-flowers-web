export type DataProvider = { name: 'appwrite' } | { name: 'neon'; connectionString: string };

const WEAK_SSL_MODES = ['prefer', 'require', 'verify-ca'];

export function withVerifiedTls(connectionString: string): string {
  const url = new URL(connectionString);
  if (WEAK_SSL_MODES.includes(url.searchParams.get('sslmode') ?? '')) {
    url.searchParams.set('sslmode', 'verify-full');
  }
  return url.toString();
}

function isPostgresUrl(value: string): boolean {
  try {
    return ['postgres:', 'postgresql:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export function readDataProvider(env: Record<string, string | undefined>): DataProvider {
  const name = env.DATA_PROVIDER?.trim() ?? '';
  if (name === '' || name === 'appwrite') return { name: 'appwrite' };
  if (name !== 'neon') throw new Error('DATA_PROVIDER must be "appwrite" or "neon".');

  const connectionString = env.DATABASE_URL?.trim() ?? '';
  if (!connectionString) throw new Error('DATA_PROVIDER=neon requires DATABASE_URL.');
  if (!isPostgresUrl(connectionString)) throw new Error('DATABASE_URL must be a Postgres connection string.');
  return { name: 'neon', connectionString: withVerifiedTls(connectionString) };
}
