import { describe, expect, it } from 'vitest';

import { readBackupBucket, readBackupRecipient, readPhotoBucket } from './settings';

const env = {
  R2_ACCOUNT_ID: 'a'.repeat(32),
  R2_ACCESS_KEY_ID: 'photo-key',
  R2_SECRET_ACCESS_KEY: 'photo-secret',
  R2_BUCKET: 'kataleya-images',
  R2_BACKUP_ACCESS_KEY_ID: 'backup-key',
  R2_BACKUP_SECRET_ACCESS_KEY: 'backup-secret',
};

describe('backup settings', () => {
  it('uses separate keys and buckets for photos and backups', () => {
    expect(readPhotoBucket(env)).toMatchObject({ credentials: { accessKeyId: 'photo-key' } });
    expect(readBackupBucket(env)).toEqual({
      bucketUrl: `https://${'a'.repeat(32)}.r2.cloudflarestorage.com/kataleya-backups`,
      credentials: { accessKeyId: 'backup-key', secretAccessKey: 'backup-secret' },
    });
  });

  it('names what is missing without showing values', () => {
    expect(() => readBackupBucket({ ...env, R2_BACKUP_SECRET_ACCESS_KEY: ' ' })).toThrow(
      'Faltan variables: R2_BACKUP_SECRET_ACCESS_KEY.',
    );
  });

  it.each(['', 'age1short', `AGE-SECRET-KEY-1${'Q'.repeat(58)}`])('rejects the recipient "%s"', (value) => {
    expect(() => readBackupRecipient({ BACKUP_AGE_RECIPIENT: value })).toThrow(/BACKUP_AGE_RECIPIENT/);
  });
});
