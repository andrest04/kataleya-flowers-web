import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { sha256 } from './format';
import { createObjectStore, type ObjectStore } from './objectStore';

interface Seen {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
}

let server: Server;
let store: ObjectStore;
let answers: { status: number; body?: string }[] = [];
let seen: Seen[] = [];

function page(keys: string[], token?: string): string {
  const contents = keys.map(
    (key) =>
      `<Contents><Key>${key}</Key><LastModified>2026-12-27T09:00:00.000Z</LastModified><ETag>&quot;abc&quot;</ETag><Size>12</Size></Contents>`,
  );
  const next = token ? `<IsTruncated>true</IsTruncated><NextContinuationToken>${token}</NextContinuationToken>` : '<IsTruncated>false</IsTruncated>';
  return `<?xml version="1.0"?><ListBucketResult>${contents.join('')}${next}</ListBucketResult>`;
}

beforeAll(async () => {
  server = createServer((request, response) => {
    request.resume().on('end', () => {
      seen.push({ method: request.method ?? '', url: request.url ?? '', headers: request.headers });
      const { body, status } = answers.shift() ?? { status: 200 };
      response.writeHead(status).end(body);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  store = createObjectStore(`http://127.0.0.1:${(server.address() as AddressInfo).port}/bucket`, {
    accessKeyId: 'key',
    secretAccessKey: 'secret',
  });
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  answers = [];
  seen = [];
});

describe('object store', () => {
  it('lists every page and decodes names', async () => {
    answers = [{ status: 200, body: page(['a&amp;b'], 'next/token=') }, { status: 200, body: page(['c']) }];
    const objects = await store.list('photos/');
    expect(objects.map(({ key }) => key)).toEqual(['a&b', 'c']);
    expect(objects[0]).toMatchObject({ size: 12, etag: 'abc', lastModified: new Date('2026-12-27T09:00:00.000Z') });
    expect(new URL(seen[1].url, 'http://x').searchParams.get('continuation-token')).toBe('next/token=');
  });

  it('does not take an unknown answer for an empty bucket', async () => {
    answers = [{ status: 200, body: '<html></html>' }];
    await expect(store.list('')).rejects.toMatchObject({ code: 'STORAGE' });
  });

  it('declares size and checksum on each write', async () => {
    const body = new TextEncoder().encode('content');
    await store.put({ key: 'data/x.age', body, sha256: sha256(body), headers: {} });
    expect(seen[0].headers).toMatchObject({ 'content-length': '7', 'x-amz-content-sha256': sha256(body) });
  });

  it('retries a temporary failure and reports a permanent one', async () => {
    answers = [{ status: 503 }, { status: 200, body: 'ok' }, { status: 403 }];
    expect(Buffer.from((await store.get('a')).body).toString()).toBe('ok');
    await expect(store.get('a')).rejects.toMatchObject({ code: 'STORAGE' });
  });

  it('reports a locked object instead of failing', async () => {
    answers = [{ status: 403 }, { status: 204 }];
    expect(await store.remove('a')).toBe('refused');
    expect(await store.remove('a')).toBe('removed');
  });
});
