import 'server-only';

import { setTimeout as wait } from 'node:timers/promises';

import { AwsV4Signer } from 'aws4fetch';

import type { R2Settings } from './r2Settings';

const RETRIES = 3;
const RETRY_BASE_MS = 100;
const REQUEST_TIMEOUT_MS = 30_000;
const TOO_MANY_REQUESTS = 429;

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

function isTemporary(status: number): boolean {
  return status >= 500 || status === TOO_MANY_REQUESTS;
}

export function createR2Client(settings: R2Settings): R2Client {
  async function request(method: 'PUT' | 'DELETE', key: string, content: R2RequestContent): Promise<Response> {
    const path = key.split('/').map(encodeURIComponent).join('/');
    const signed = await new AwsV4Signer({
      method,
      url: `${settings.bucketUrl}/${path}`,
      headers: content.headers,
      body: content.body,
      accessKeyId: settings.accessKeyId,
      secretAccessKey: settings.secretAccessKey,
      service: 's3',
      region: 'auto',
    }).sign();

    return fetch(signed.url, {
      method,
      headers: signed.headers,
      body: content.body,
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  }

  async function send(method: 'PUT' | 'DELETE', key: string, content: R2RequestContent = {}): Promise<void> {
    let response = await request(method, key, content);
    for (let retry = 0; retry < RETRIES && isTemporary(response.status); retry += 1) {
      await wait(RETRY_BASE_MS * 2 ** retry);
      response = await request(method, key, content);
    }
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
