import type { R2Credentials } from '../r2/signedRequest.ts';
import { isBackupRecipient } from './encryption.ts';
import { BackupError } from './errors.ts';

export const BACKUP_BUCKET = 'kataleya-backups';

const ACCOUNT_ID = /^[a-f0-9]{32}$/;
const BUCKET = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;

type Environment = Record<string, string | undefined>;

export interface BucketSettings {
  bucketUrl: string;
  credentials: R2Credentials;
}

function requireVariables<Name extends string>(env: Environment, names: readonly Name[]): Record<Name, string> {
  const missing = names.filter((name) => !env[name]?.trim());
  if (missing.length > 0) throw new BackupError('CONFIGURATION', `Faltan variables: ${missing.join(', ')}.`);
  return Object.fromEntries(names.map((name) => [name, env[name]?.trim()])) as Record<Name, string>;
}

function bucketUrl(accountId: string, bucket: string): string {
  if (!ACCOUNT_ID.test(accountId)) throw new BackupError('CONFIGURATION', 'R2_ACCOUNT_ID no es un id de cuenta válido.');
  if (!BUCKET.test(bucket)) throw new BackupError('CONFIGURATION', 'El nombre del bucket no es válido.');
  return `https://${accountId}.r2.cloudflarestorage.com/${bucket}`;
}

export function readBackupBucket(env: Environment): BucketSettings {
  const values = requireVariables(env, ['R2_ACCOUNT_ID', 'R2_BACKUP_ACCESS_KEY_ID', 'R2_BACKUP_SECRET_ACCESS_KEY']);
  return {
    bucketUrl: bucketUrl(values.R2_ACCOUNT_ID, BACKUP_BUCKET),
    credentials: { accessKeyId: values.R2_BACKUP_ACCESS_KEY_ID, secretAccessKey: values.R2_BACKUP_SECRET_ACCESS_KEY },
  };
}

export function readPhotoBucket(env: Environment, bucket = env.R2_BUCKET): BucketSettings {
  const values = requireVariables({ ...env, R2_BUCKET: bucket }, [
    'R2_ACCOUNT_ID',
    'R2_ACCESS_KEY_ID',
    'R2_SECRET_ACCESS_KEY',
    'R2_BUCKET',
  ]);
  return {
    bucketUrl: bucketUrl(values.R2_ACCOUNT_ID, values.R2_BUCKET),
    credentials: { accessKeyId: values.R2_ACCESS_KEY_ID, secretAccessKey: values.R2_SECRET_ACCESS_KEY },
  };
}

export function readBackupRecipient(env: Environment): string {
  const { BACKUP_AGE_RECIPIENT } = requireVariables(env, ['BACKUP_AGE_RECIPIENT']);
  if (!isBackupRecipient(BACKUP_AGE_RECIPIENT)) {
    throw new BackupError('CONFIGURATION', 'BACKUP_AGE_RECIPIENT no es una clave pública de age válida.');
  }
  return BACKUP_AGE_RECIPIENT;
}
