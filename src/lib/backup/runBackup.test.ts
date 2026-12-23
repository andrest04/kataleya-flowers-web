import { generateX25519Identity, identityToRecipient } from 'age-encryption';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { decryptWith } from './encryption';
import { parseManifest } from './format';
import { type BackupInput, runBackup } from './runBackup';
import { unpackSnapshot } from './snapshot';
import { createFakeDatabase, type FakeDatabase } from './testUtils/fakeDatabase';
import { createMemoryStore, type MemoryStore } from './testUtils/memoryStore';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const PRIVATE_VALUE = 'ana@example.com';

let identity: string;
let recipient: string;
let time: Date;
let database: FakeDatabase;
let source: MemoryStore;
let target: MemoryStore;
let input: BackupInput;

const now = () => time;

async function addPhoto(key: string, content: string): Promise<void> {
  await source.put({
    key,
    body: new TextEncoder().encode(content),
    sha256: '',
    headers: { 'content-type': 'image/webp', 'cache-control': 'public' },
  });
}

function manifestKeys(): string[] {
  return [...target.objects.keys()].filter((key) => key.startsWith('manifests/')).sort();
}

function manifest(key: string | undefined) {
  return parseManifest(target.objects.get(key ?? '')?.body ?? '');
}

async function backUpWeeks(weeks: number): Promise<void> {
  for (let week = 0; week < weeks; week += 1) {
    await runBackup(input);
    time = new Date(time.getTime() + WEEK_MS);
  }
}

beforeAll(async () => {
  identity = await generateX25519Identity();
  recipient = await identityToRecipient(identity);
});

beforeEach(async () => {
  time = new Date('2026-12-27T09:00:00.000Z');
  database = createFakeDatabase({
    complaints: [`{"id": "c1", "consumer_email": "${PRIVATE_VALUE}"}`],
    products: ['{"id": "p1", "price": 120.50}', '{"id": "p2", "price": 90.00}'],
    rate_limits: ['{"id": "r1"}'],
    auth_sessions: ['{"id": "s1", "token": "session-token"}'],
    auth_verifications: ['{"id": "v1"}'],
  });
  source = createMemoryStore(now);
  target = createMemoryStore(now);
  input = { client: database, source, target, recipient, now };
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  await addPhoto('productos/a/400.webp', 'photo a');
  await addPhoto('productos/b/400.webp', 'photo b');
});

describe('runBackup', () => {
  it('stores data that only the recovery key opens, without the excluded tables', async () => {
    const summary = await runBackup(input);
    expect(summary).toMatchObject({ rows: 3, tables: 2, photos: 2, copiedPhotos: 2, keptBackups: 1 });

    const { data, tables } = manifest(manifestKeys()[0]);
    expect(tables).toEqual({ complaints: 1, products: 2 });
    const stored = target.objects.get(data.object)?.body ?? new Uint8Array();
    const snapshot = unpackSnapshot(await decryptWith(identity, stored));
    expect(snapshot.tables.products).toEqual(database.tables.products);
    expect(snapshot.migrations).toEqual([{ name: '0001_initial.sql', checksum: 'abc' }]);
    await expect(decryptWith(await generateX25519Identity(), stored)).rejects.toMatchObject({ code: 'CORRUPT' });
  });

  it('keeps personal data out of names, headers and the manifest', async () => {
    await runBackup(input);
    for (const [key, { body, headers }] of target.objects) {
      const visible = `${key} ${JSON.stringify(headers)} ${Buffer.from(body).toString('latin1')}`;
      expect(visible).not.toContain(PRIVATE_VALUE);
    }
  });

  it('includes a table added later without code changes', async () => {
    database.tables.gift_cards = ['{"id": "g1"}'];
    await runBackup(input);
    expect(manifest(manifestKeys()[0]).tables.gift_cards).toBe(1);
  });

  it('fails loudly when tables live outside the public schema', async () => {
    database.schema = 'other';
    await expect(runBackup(input)).rejects.toMatchObject({ code: 'DATABASE_SHAPE' });
    expect(target.objects.size).toBe(0);
  });

  it('reads one consistent, read-only snapshot and always closes the transaction', async () => {
    await runBackup(input);
    expect(database.queries[0]).toBe('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    expect(database.queries.at(-1)).toBe('ROLLBACK');
  });

  it('refuses to run twice at the same time', async () => {
    database.lockIsFree = false;
    await expect(runBackup(input)).rejects.toMatchObject({ code: 'IN_PROGRESS' });
    expect(target.objects.size).toBe(0);
  });

  it('copies only new photos on the next run', async () => {
    await backUpWeeks(1);
    await addPhoto('productos/c/400.webp', 'photo c');
    source.reads = [];
    const summary = await runBackup(input);
    expect(source.reads).toEqual(['productos/c/400.webp']);
    expect(summary).toMatchObject({ photos: 3, copiedPhotos: 1 });
  });

  it('copies every photo again when the recovery key changes', async () => {
    await backUpWeeks(1);
    const newIdentity = await generateX25519Identity();
    input.recipient = await identityToRecipient(newIdentity);
    expect(await runBackup(input)).toMatchObject({ photos: 2, copiedPhotos: 2 });
    const [photo] = manifest(manifestKeys().at(-1)).photos;
    const stored = target.objects.get(photo.object)?.body ?? new Uint8Array();
    expect(Buffer.from(await decryptWith(newIdentity, stored)).toString()).toBe('photo a');
  });

  it('leaves no manifest when an upload fails and reuses the finished photos later', async () => {
    let puts = 0;
    target.onPut = () => {
      puts += 1;
      if (puts > 1) throw new Error('connection lost');
    };
    await expect(runBackup(input)).rejects.toThrow('connection lost');
    expect(manifestKeys()).toEqual([]);

    target.onPut = null;
    expect(await runBackup(input)).toMatchObject({ photos: 2, copiedPhotos: 1 });
  });

  it('leaves no manifest when a stored object is damaged', async () => {
    target.onPut = (object) => {
      if (object.key.startsWith('data/')) object.body = object.body.slice(1);
    };
    await expect(runBackup(input)).rejects.toMatchObject({ code: 'STORAGE' });
    expect(manifestKeys()).toEqual([]);
  });

  it('stops before the time limit without publishing a partial backup', async () => {
    target.onPut = () => {
      time = new Date(time.getTime() + 300_000);
    };
    for (let index = 0; index < 20; index += 1) await addPhoto(`productos/x${index}/400.webp`, `photo ${index}`);
    await expect(runBackup(input)).rejects.toMatchObject({ code: 'TIMEOUT' });
    expect(manifestKeys()).toEqual([]);
  });

  it('makes a fresh copy of old photos so the bucket lock keeps covering them', async () => {
    await backUpWeeks(5);
    const [first] = manifest(manifestKeys()[0]).photos;
    expect((await runBackup(input)).copiedPhotos).toBe(2);
    const latest = manifest(manifestKeys().at(-1)).photos.find(({ key }) => key === first.key);
    expect(latest?.object).not.toBe(first.object);
    expect(latest?.sha256).toBe(first.sha256);
  });

  it('still works when the previous manifest is unreadable', async () => {
    await backUpWeeks(1);
    target.objects.set(manifestKeys()[0], { body: new TextEncoder().encode('{'), headers: {}, lastModified: time });
    expect(await runBackup(input)).toMatchObject({ photos: 2, copiedPhotos: 0, keptBackups: null });
  });
});

describe('retention', () => {
  it('keeps the latest eight backups and every file they need', async () => {
    await backUpWeeks(14);
    const kept = manifestKeys();
    expect(kept).toHaveLength(8);
    for (const key of kept) {
      const { data, photos } = manifest(key);
      for (const { object } of [data, ...photos]) expect(target.objects.has(object)).toBe(true);
    }
    expect([...target.objects.keys()].filter((key) => key.startsWith('data/'))).toHaveLength(8);
  });

  it('keeps everything while the bucket refuses to delete', async () => {
    target.refuseRemovals = true;
    await backUpWeeks(12);
    expect(manifestKeys()).toHaveLength(12);
  });

  it('never deletes a photo removed from the site while a kept backup needs it', async () => {
    await backUpWeeks(4);
    source.objects.delete('productos/a/400.webp');
    await backUpWeeks(6);
    const withPhoto = manifestKeys().filter((key) => manifest(key).photos.some(({ key: photo }) => photo.includes('/a/')));
    expect(withPhoto.length).toBeGreaterThan(0);
    for (const key of withPhoto) {
      for (const { object } of manifest(key).photos) expect(target.objects.has(object)).toBe(true);
    }
  });

  it('deletes nothing else when a kept manifest cannot be read', async () => {
    await backUpWeeks(9);
    const before = [...target.objects.keys()].filter((key) => key.startsWith('photos/'));
    target.objects.set(manifestKeys().at(-1) ?? '', { body: new TextEncoder().encode('{'), headers: {}, lastModified: time });
    expect((await runBackup(input)).keptBackups).toBeNull();
    for (const key of before) expect(target.objects.has(key)).toBe(true);
  });
});
