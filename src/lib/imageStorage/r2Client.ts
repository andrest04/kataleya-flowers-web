import 'server-only';

import { encodeObjectKey, sendR2Request } from '../r2/signedRequest';
import type { R2Settings } from './r2Settings';

export interface R2Object {
  key: string;
  body: Buffer;
  contentType: string;
  cacheControl: string;
}

export interface R2Client {
  put(object: R2Object): Promise<void>;
  remove(key: string): Promise<void>;
}

interface R2RequestContent {
  body?: Uint8Array<ArrayBuffer>;
  headers?: Record<string, string>;
}

export function createR2Client(settings: R2Settings): R2Client {
  async function send(method: 'PUT' | 'DELETE', key: string, content: R2RequestContent = {}): Promise<void> {
    const url = `${settings.bucketUrl}/${encodeObjectKey(key)}`;
    const response = await sendR2Request(settings, { method, url, ...content });
    if (!response.ok) throw new Error(`R2 ${method} ${key} failed with status ${response.status}.`);
  }

  return {
    put: ({ body, cacheControl, contentType, key }) =>
      send('PUT', key, {
        body: new Uint8Array(body),
        headers: { 'Cache-Control': cacheControl, 'Content-Type': contentType },
      }),
    remove: (key) => send('DELETE', key),
  };
}
