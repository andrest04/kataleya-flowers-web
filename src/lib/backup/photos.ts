import { encryptFor } from './encryption.ts';
import { BackupError } from './errors.ts';
import { type BackupPhoto, PHOTO_PREFIX, photoKey, sha256 } from './format.ts';
import type { ObjectStore, StoredObject } from './objectStore.ts';

const PARALLEL_PHOTOS = 6;
const REFRESH_AFTER_MS = 28 * 24 * 60 * 60 * 1000;
const METADATA = {
  cacheControl: 'x-amz-meta-photo-cache-control',
  contentType: 'x-amz-meta-photo-content-type',
  sha256: 'x-amz-meta-photo-sha256',
  size: 'x-amz-meta-photo-size',
  storedSha256: 'x-amz-meta-stored-sha256',
} as const;

export interface PhotoBackupInput {
  source: ObjectStore;
  target: ObjectStore;
  recipient: string;
  backupId: string;
  previous: readonly BackupPhoto[];
  now: Date;
  isPastDeadline: () => boolean;
  isPastRefreshTime: () => boolean;
}

export interface PhotoBackupResult {
  photos: BackupPhoto[];
  copied: number;
}

export function photoId({ etag, key, size }: Pick<StoredObject, 'etag' | 'key' | 'size'>): string {
  return sha256([key, etag, size].join('\n'));
}

async function eachInParallel<T>(items: readonly T[], work: (item: T) => Promise<void>): Promise<void> {
  const pending = [...items];
  let failed = false;
  await Promise.all(
    Array.from({ length: PARALLEL_PHOTOS }, async () => {
      for (let item = pending.shift(); item !== undefined && !failed; item = pending.shift()) {
        try {
          await work(item);
        } catch (error) {
          failed = true;
          throw error;
        }
      }
    }),
  );
}

function newestCopies(objects: readonly StoredObject[]): Map<string, StoredObject> {
  const copies = new Map<string, StoredObject>();
  for (const object of objects) {
    const id = object.key.slice(PHOTO_PREFIX.length).split('/')[0];
    const current = copies.get(id);
    if (!current || current.lastModified < object.lastModified) copies.set(id, object);
  }
  return copies;
}

export async function backUpPhotos(input: PhotoBackupInput): Promise<PhotoBackupResult> {
  const { backupId, isPastDeadline, isPastRefreshTime, now, previous, recipient, source, target } = input;
  const originals = await source.list('');
  const copies = newestCopies(await target.list(PHOTO_PREFIX));
  const known = new Map(previous.map((photo) => [photo.object, photo]));
  const photos = new Map<string, BackupPhoto>();
  const stale: { original: StoredObject; copiedAt: number }[] = [];
  let copied = 0;

  async function describeCopy(original: StoredObject, copy: StoredObject): Promise<BackupPhoto | null> {
    const recorded = known.get(copy.key);
    if (recorded) return recorded.storedSize === copy.size ? { ...recorded, key: original.key } : null;
    const headers = await target.head(copy.key);
    const plainSha256 = headers?.get(METADATA.sha256);
    const storedSha256 = headers?.get(METADATA.storedSha256);
    if (!headers || !plainSha256 || !storedSha256) return null;
    return {
      key: original.key,
      object: copy.key,
      contentType: headers.get(METADATA.contentType) ?? '',
      cacheControl: headers.get(METADATA.cacheControl) ?? '',
      size: original.size,
      sha256: plainSha256,
      storedSize: copy.size,
      storedSha256,
    };
  }

  async function copyPhoto(original: StoredObject): Promise<BackupPhoto> {
    const { body, headers } = await source.get(original.key);
    if (body.length !== original.size) throw new BackupError('STORAGE', 'Una foto cambió mientras se copiaba.');
    const encrypted = await encryptFor(recipient, body);
    const photo: BackupPhoto = {
      key: original.key,
      object: photoKey(photoId(original), backupId),
      contentType: headers.get('content-type') ?? '',
      cacheControl: headers.get('cache-control') ?? '',
      size: body.length,
      sha256: sha256(body),
      storedSize: encrypted.length,
      storedSha256: sha256(encrypted),
    };
    await target.put({
      key: photo.object,
      body: encrypted,
      sha256: photo.storedSha256,
      headers: {
        'Content-Type': 'application/octet-stream',
        [METADATA.cacheControl]: photo.cacheControl,
        [METADATA.contentType]: photo.contentType,
        [METADATA.sha256]: photo.sha256,
        [METADATA.size]: String(photo.size),
        [METADATA.storedSha256]: photo.storedSha256,
      },
    });
    copied += 1;
    return photo;
  }

  await eachInParallel(originals, async (original) => {
    if (isPastDeadline()) throw new BackupError('TIMEOUT', 'Las fotos no entraron en el tiempo disponible.');
    const copy = copies.get(photoId(original));
    const reusable = copy && (await describeCopy(original, copy));
    photos.set(original.key, reusable ?? (await copyPhoto(original)));
    if (copy && reusable && now.getTime() - copy.lastModified.getTime() > REFRESH_AFTER_MS) {
      stale.push({ original, copiedAt: copy.lastModified.getTime() });
    }
  });

  stale.sort((left, right) => left.copiedAt - right.copiedAt);
  await eachInParallel(stale, async ({ original }) => {
    if (isPastRefreshTime()) return;
    photos.set(original.key, await copyPhoto(original));
  });

  return { photos: originals.flatMap(({ key }) => photos.get(key) ?? []), copied };
}
