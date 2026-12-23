import { sha256 } from '../format';
import type { NewObject, ObjectStore } from '../objectStore';

interface MemoryObject {
  body: Uint8Array<ArrayBuffer>;
  headers: Record<string, string>;
  lastModified: Date;
}

export interface MemoryStore extends ObjectStore {
  objects: Map<string, MemoryObject>;
  refuseRemovals: boolean;
  onPut: ((object: NewObject) => void) | null;
  reads: string[];
}

export function createMemoryStore(now: () => Date): MemoryStore {
  const objects = new Map<string, MemoryObject>();
  const store: MemoryStore = {
    objects,
    refuseRemovals: false,
    onPut: null,
    reads: [],
    list: (prefix) =>
      Promise.resolve(
        [...objects]
          .filter(([key]) => key.startsWith(prefix))
          .map(([key, { body, lastModified }]) => ({ key, size: body.length, etag: sha256(body), lastModified })),
      ),
    get: (key) => {
      store.reads.push(key);
      const object = objects.get(key);
      if (!object) return Promise.reject(new Error(`missing ${key}`));
      return Promise.resolve({ body: object.body, headers: new Headers(object.headers) });
    },
    head: (key) => Promise.resolve(objects.has(key) ? new Headers(objects.get(key)?.headers) : null),
    put: async (object) => {
      await Promise.resolve();
      store.onPut?.(object);
      objects.set(object.key, { body: object.body, headers: object.headers, lastModified: now() });
    },
    remove: (key) => {
      if (store.refuseRemovals) return Promise.resolve('refused');
      objects.delete(key);
      return Promise.resolve('removed');
    },
  };
  return store;
}
