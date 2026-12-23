export interface R2Settings {
  accessKeyId: string;
  secretAccessKey: string;
  bucketUrl: string;
  publicOrigin: string;
}

const VARIABLES = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET',
  'R2_PUBLIC_URL',
] as const;

const ACCOUNT_ID = /^[a-f0-9]{32}$/;
const BUCKET = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;

function publicOrigin(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('R2_PUBLIC_URL must be a valid URL.');
  }
  if (url.protocol !== 'https:' || url.href !== `${url.origin}/`) {
    throw new Error('R2_PUBLIC_URL must be an https origin without path, query or credentials.');
  }
  return url.origin;
}

export function readR2Settings(env: Record<string, string | undefined>): R2Settings | null {
  const [accountId, accessKeyId, secretAccessKey, bucket, publicUrl] = VARIABLES.map(
    (name) => env[name]?.trim() ?? '',
  );
  const missing = VARIABLES.filter((name) => !env[name]?.trim());
  if (missing.length === VARIABLES.length) return null;
  if (missing.length > 0) {
    throw new Error(`Incomplete R2 configuration, missing: ${missing.join(', ')}.`);
  }
  if (!ACCOUNT_ID.test(accountId)) throw new Error('R2_ACCOUNT_ID is not a valid account id.');
  if (!BUCKET.test(bucket)) throw new Error('R2_BUCKET is not a valid bucket name.');

  return {
    accessKeyId,
    secretAccessKey,
    bucketUrl: `https://${accountId}.r2.cloudflarestorage.com/${bucket}`,
    publicOrigin: publicOrigin(publicUrl),
  };
}
