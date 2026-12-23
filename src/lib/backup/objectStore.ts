import { encodeObjectKey, type R2Credentials, sendR2Request } from '../r2/signedRequest.ts';
import { BackupError } from './errors.ts';

const NOT_FOUND = 404;
const REFUSED_STATUSES = [403, 409];
const ENTITIES: Record<string, string> = { amp: '&', apos: "'", gt: '>', lt: '<', quot: '"' };

export interface StoredObject {
  key: string;
  size: number;
  etag: string;
  lastModified: Date;
}

export interface NewObject {
  key: string;
  body: Uint8Array<ArrayBuffer>;
  sha256: string;
  headers: Record<string, string>;
}

export interface ObjectStore {
  list(prefix: string): Promise<StoredObject[]>;
  get(key: string): Promise<{ body: Uint8Array<ArrayBuffer>; headers: Headers }>;
  head(key: string): Promise<Headers | null>;
  put(object: NewObject): Promise<void>;
  remove(key: string): Promise<'removed' | 'refused'>;
}

function decodeXml(value: string): string {
  return value.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (entity, decimal?: string, hex?: string, name?: string) => {
    if (decimal) return String.fromCodePoint(Number(decimal));
    if (hex) return String.fromCodePoint(Number.parseInt(hex, 16));
    return ENTITIES[name ?? ''] ?? entity;
  });
}

function xmlValue(xml: string, tag: string): string {
  const value = new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(xml)?.[1];
  return decodeXml(value ?? '');
}

function parseObjects(xml: string): StoredObject[] {
  return [...xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)].map(([, content]) => ({
    key: xmlValue(content, 'Key'),
    size: Number(xmlValue(content, 'Size')),
    etag: xmlValue(content, 'ETag').replaceAll('"', ''),
    lastModified: new Date(xmlValue(content, 'LastModified')),
  }));
}

function failure(action: string, status: number): BackupError {
  return new BackupError('STORAGE', `R2 no pudo ${action} (código ${status}).`);
}

export function createObjectStore(bucketUrl: string, credentials: R2Credentials): ObjectStore {
  const urlOf = (key: string) => `${bucketUrl}/${encodeObjectKey(key)}`;

  return {
    async list(prefix) {
      const objects: StoredObject[] = [];
      let token = '';
      do {
        const query = new URLSearchParams({ 'list-type': '2', prefix });
        if (token) query.set('continuation-token', token);
        const response = await sendR2Request(credentials, { method: 'GET', url: `${bucketUrl}?${query.toString()}` });
        if (!response.ok) throw failure('listar', response.status);
        const xml = await response.text();
        if (!xml.includes('<ListBucketResult')) throw new BackupError('STORAGE', 'R2 devolvió una lista que no se entiende.');
        objects.push(...parseObjects(xml));
        token = xmlValue(xml, 'IsTruncated') === 'true' ? xmlValue(xml, 'NextContinuationToken') : '';
      } while (token);
      return objects;
    },

    async get(key) {
      const response = await sendR2Request(credentials, { method: 'GET', url: urlOf(key) });
      if (!response.ok) throw failure('leer', response.status);
      return { body: new Uint8Array(await response.arrayBuffer()), headers: response.headers };
    },

    async head(key) {
      const response = await sendR2Request(credentials, { method: 'HEAD', url: urlOf(key) });
      if (response.status === NOT_FOUND) return null;
      if (!response.ok) throw failure('consultar', response.status);
      return response.headers;
    },

    async put({ body, headers, key, sha256 }) {
      const response = await sendR2Request(credentials, {
        method: 'PUT',
        url: urlOf(key),
        body,
        headers: { ...headers, 'X-Amz-Content-Sha256': sha256 },
      });
      if (!response.ok) throw failure('escribir', response.status);
    },

    async remove(key) {
      const response = await sendR2Request(credentials, { method: 'DELETE', url: urlOf(key) });
      if (response.ok || response.status === NOT_FOUND) return 'removed';
      if (REFUSED_STATUSES.includes(response.status)) return 'refused';
      throw failure('borrar', response.status);
    },
  };
}
