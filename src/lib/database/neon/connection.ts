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

export function readDatabaseUrl(env: Record<string, string | undefined>): string {
  const connectionString = env.DATABASE_URL?.trim() ?? '';
  if (!connectionString) throw new Error('DATABASE_URL is required.');
  if (!isPostgresUrl(connectionString)) throw new Error('DATABASE_URL must be a Postgres connection string.');
  return withVerifiedTls(connectionString);
}
