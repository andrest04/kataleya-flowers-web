import { encryptFor } from './encryption.ts';
import { BackupError } from './errors.ts';
import {
  BACKUP_FORMAT,
  type BackupManifest,
  type BackupPhoto,
  DATA_PREFIX,
  dataKey,
  MANIFEST_PREFIX,
  manifestKey,
  newBackupId,
  parseManifest,
  PHOTO_PREFIX,
  sha256,
} from './format.ts';
import type { ObjectStore } from './objectStore.ts';
import { backUpPhotos } from './photos.ts';
import { pruneBackups } from './retention.ts';
import { countRows, packSnapshot, type QueryClient, readSnapshot, selectRows } from './snapshot.ts';

const LOCK_KEY = 7_254_012;
const DEADLINE_MS = 240_000;
const REFRESH_TIME_MS = 120_000;

export interface BackupInput {
  client: QueryClient;
  source: ObjectStore;
  target: ObjectStore;
  recipient: string;
  now?: () => Date;
}

export interface BackupSummary {
  id: string;
  rows: number;
  tables: number;
  photos: number;
  copiedPhotos: number;
  storedBytes: number;
  keptBackups: number | null;
  durationMs: number;
}

async function readPreviousPhotos(target: ObjectStore): Promise<BackupPhoto[]> {
  const latest = (await target.list(MANIFEST_PREFIX)).map(({ key }) => key).sort().at(-1);
  if (!latest) return [];
  try {
    return parseManifest((await target.get(latest)).body).photos;
  } catch {
    console.error('[backup] the previous manifest could not be read');
    return [];
  }
}

async function verifyStored(target: ObjectStore, { data, photos }: BackupManifest): Promise<void> {
  const stored = [...(await target.list(DATA_PREFIX)), ...(await target.list(PHOTO_PREFIX))];
  const sizes = new Map(stored.map(({ key, size }) => [key, size]));
  const incomplete = [data, ...photos].some(({ object, storedSize }) => sizes.get(object) !== storedSize);
  if (incomplete || sha256((await target.get(data.object)).body) !== data.storedSha256) {
    throw new BackupError('STORAGE', 'El respaldo guardado no coincide con lo enviado.');
  }
}

async function pruneSafely(target: ObjectStore, now: Date): Promise<number | null> {
  try {
    return (await pruneBackups(target, now)).backups;
  } catch (error) {
    console.error('[backup] old backups were not cleaned up', error instanceof BackupError ? error.message : '');
    return null;
  }
}

async function backUpInTransaction(input: BackupInput): Promise<BackupSummary> {
  const { client, recipient, source, target } = input;
  const now = input.now ?? (() => new Date());
  const startedAt = now();
  const elapsed = () => now().getTime() - startedAt.getTime();

  const [lock] = await selectRows<{ acquired: boolean }>(client, 'SELECT pg_try_advisory_xact_lock($1) AS acquired', [
    LOCK_KEY,
  ]);
  if (!lock.acquired) throw new BackupError('IN_PROGRESS', 'Ya hay otro respaldo en marcha.');

  const id = newBackupId(startedAt);
  const snapshot = await readSnapshot(client);
  const tables = countRows(snapshot.tables);
  const { copied, photos } = await backUpPhotos({
    source,
    target,
    recipient,
    backupId: id,
    previous: await readPreviousPhotos(target),
    now: startedAt,
    isPastDeadline: () => elapsed() > DEADLINE_MS,
    isPastRefreshTime: () => elapsed() > REFRESH_TIME_MS,
  });

  const encrypted = await encryptFor(recipient, packSnapshot(snapshot));
  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    id,
    createdAt: startedAt.toISOString(),
    migrations: snapshot.migrations.map(({ name }) => name),
    tables,
    data: { object: dataKey(id), storedSize: encrypted.length, storedSha256: sha256(encrypted) },
    photos,
  };
  await target.put({
    key: manifest.data.object,
    body: encrypted,
    sha256: manifest.data.storedSha256,
    headers: { 'Content-Type': 'application/octet-stream' },
  });
  await verifyStored(target, manifest);
  await client.query('SELECT 1');

  const body = new TextEncoder().encode(JSON.stringify(manifest));
  await target.put({
    key: manifestKey(id),
    body,
    sha256: sha256(body),
    headers: { 'Content-Type': 'application/json' },
  });
  if (sha256((await target.get(manifestKey(id))).body) !== sha256(body)) {
    throw new BackupError('STORAGE', 'El resumen guardado no coincide con lo enviado.');
  }

  return {
    id,
    rows: Object.values(tables).reduce((total, count) => total + count, 0),
    tables: Object.keys(tables).length,
    photos: photos.length,
    copiedPhotos: copied,
    storedBytes: photos.reduce((total, { storedSize }) => total + storedSize, encrypted.length + body.length),
    keptBackups: await pruneSafely(target, startedAt),
    durationMs: elapsed(),
  };
}

export async function runBackup(input: BackupInput): Promise<BackupSummary> {
  const { client } = input;
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    await client.query('SET LOCAL idle_in_transaction_session_timeout = 0');
    return await backUpInTransaction(input);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
  }
}
