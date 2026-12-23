import { DATA_PREFIX, MANIFEST_PREFIX, parseManifest, PHOTO_PREFIX } from './format.ts';
import type { ObjectStore } from './objectStore.ts';

export const KEPT_BACKUPS = 8;
const LOCK_MS = 49 * 24 * 60 * 60 * 1000;

export interface PruneResult {
  backups: number;
  removed: number;
}

export async function pruneBackups(target: ObjectStore, now: Date): Promise<PruneResult> {
  const isUnlocked = ({ lastModified }: { lastModified: Date }) => now.getTime() - lastModified.getTime() > LOCK_MS;
  const manifests = (await target.list(MANIFEST_PREFIX)).sort((left, right) => right.key.localeCompare(left.key));
  const kept = manifests.slice(0, KEPT_BACKUPS);
  let removed = 0;

  for (const manifest of manifests.slice(KEPT_BACKUPS)) {
    if (isUnlocked(manifest) && (await target.remove(manifest.key)) === 'removed') removed += 1;
    else kept.push(manifest);
  }

  const referenced = new Set<string>();
  for (const { key } of kept) {
    const { data, photos } = parseManifest((await target.get(key)).body);
    referenced.add(data.object);
    for (const { object } of photos) referenced.add(object);
  }

  const stored = [...(await target.list(DATA_PREFIX)), ...(await target.list(PHOTO_PREFIX))];
  for (const object of stored) {
    if (referenced.has(object.key) || !isUnlocked(object)) continue;
    if ((await target.remove(object.key)) === 'removed') removed += 1;
  }
  return { backups: kept.length, removed };
}
