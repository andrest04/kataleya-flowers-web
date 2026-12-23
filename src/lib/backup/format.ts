import { createHash, randomBytes } from 'node:crypto';

import { z } from 'zod';

import { BackupError } from './errors.ts';

export const BACKUP_FORMAT = 1;
export const MANIFEST_PREFIX = 'manifests/';
export const DATA_PREFIX = 'data/';
export const PHOTO_PREFIX = 'photos/';

const sha256Schema = z.string().regex(/^[0-9a-f]{64}$/);
const sizeSchema = z.number().int().nonnegative();
const objectName = (prefix: string) =>
  z.string().regex(new RegExp(`^${prefix}[A-Za-z0-9-]+(?:/[A-Za-z0-9-]+)?(?:\\.json\\.gz)?\\.age$`));

const photoSchema = z.object({
  key: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]*(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)*$/),
  object: objectName(PHOTO_PREFIX),
  contentType: z.string(),
  cacheControl: z.string(),
  size: sizeSchema,
  sha256: sha256Schema,
  storedSize: sizeSchema,
  storedSha256: sha256Schema,
});

const manifestSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  id: z.string().regex(/^\d{8}T\d{6}Z-[0-9a-f]{8}$/),
  createdAt: z.iso.datetime(),
  migrations: z.array(z.string()),
  tables: z.record(z.string(), sizeSchema),
  data: z.object({ object: objectName(DATA_PREFIX), storedSize: sizeSchema, storedSha256: sha256Schema }),
  photos: z.array(photoSchema),
});

export type BackupPhoto = z.infer<typeof photoSchema>;
export type BackupManifest = z.infer<typeof manifestSchema>;

export function sha256(content: string | Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}

export function newBackupId(now: Date): string {
  const time = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  return `${time}-${randomBytes(4).toString('hex')}`;
}

export function manifestKey(id: string): string {
  return `${MANIFEST_PREFIX}${id}.json`;
}

export function dataKey(id: string): string {
  return `${DATA_PREFIX}${id}.json.gz.age`;
}

export function photoKey(photoId: string, backupId: string): string {
  return `${PHOTO_PREFIX}${photoId}/${backupId}.age`;
}

export function parseManifest(content: string | Uint8Array): BackupManifest {
  try {
    const text = typeof content === 'string' ? content : new TextDecoder().decode(content);
    return manifestSchema.parse(JSON.parse(text));
  } catch {
    throw new BackupError('CORRUPT', 'El resumen del respaldo no es válido.');
  }
}
