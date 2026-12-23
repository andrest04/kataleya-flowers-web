import 'server-only';

import { AwsClient } from 'aws4fetch';

import type { R2Settings } from './r2Settings';

const RETRIES = 3;
const REQUEST_TIMEOUT_MS = 30_000;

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

export function createR2Client(settings: R2Settings): R2Client {
  const client = new AwsClient({
    accessKeyId: settings.accessKeyId,
    secretAccessKey: settings.secretAccessKey,
    service: 's3',
    region: 'auto',
    retries: RETRIES,
  });

  async function send(method: 'PUT' | 'DELETE', key: string, init: RequestInit = {}): Promise<void> {
    const path = key.split('/').map(encodeURIComponent).join('/');
    const response = await client.fetch(`${settings.bucketUrl}/${path}`, {
      ...init,
      method,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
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
