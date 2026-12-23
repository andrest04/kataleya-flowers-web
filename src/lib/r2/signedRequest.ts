import { setTimeout as wait } from 'node:timers/promises';

import { AwsV4Signer } from 'aws4fetch';

const RETRIES = 3;
const RETRY_BASE_MS = 100;
const REQUEST_TIMEOUT_MS = 30_000;
const TOO_MANY_REQUESTS = 429;

export interface R2Credentials {
  accessKeyId: string;
  secretAccessKey: string;
}

export interface R2Request {
  method: 'GET' | 'HEAD' | 'PUT' | 'DELETE';
  url: string;
  headers?: Record<string, string>;
  body?: Uint8Array<ArrayBuffer>;
}

function isTemporary(status: number): boolean {
  return status >= 500 || status === TOO_MANY_REQUESTS;
}

export function encodeObjectKey(key: string): string {
  return key.split('/').map(encodeURIComponent).join('/');
}

async function sendOnce(credentials: R2Credentials, { body, headers, method, url }: R2Request): Promise<Response> {
  const signed = await new AwsV4Signer({
    method,
    url,
    headers,
    body,
    accessKeyId: credentials.accessKeyId,
    secretAccessKey: credentials.secretAccessKey,
    service: 's3',
    region: 'auto',
  }).sign();

  return fetch(signed.url, {
    method,
    headers: signed.headers,
    body,
    cache: 'no-store',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
}

export async function sendR2Request(credentials: R2Credentials, request: R2Request): Promise<Response> {
  for (let attempt = 0; ; attempt += 1) {
    const isLastAttempt = attempt === RETRIES;
    try {
      const response = await sendOnce(credentials, request);
      if (isLastAttempt || !isTemporary(response.status)) return response;
    } catch (error) {
      if (isLastAttempt) throw error;
    }
    await wait(RETRY_BASE_MS * 2 ** attempt);
  }
}
