import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'bun:test';
import sharp from 'sharp';

const settings = {
  accessKeyId: 'key',
  secretAccessKey: 'secret',
  bucketUrl: '',
  publicOrigin: 'https://img.example.com',
};

vi.mock('./r2Config', () => ({ getR2Config: () => settings }));

const { r2ImageStorageProvider } = await import('./r2Provider');

interface StoredObject {
  bytes: number;
  cacheControl: string | undefined;
  contentType: string | undefined;
}

const objects = new Map<string, StoredObject>();
const authorizations: string[] = [];
let failOn: ((method: string, key: string) => boolean) | null = null;
let temporaryFailure: (() => boolean) | null = null;
let server: Server;

beforeAll(async () => {
  server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      const method = request.method ?? '';
      const key = (request.url ?? '').replace('/bucket/', '');
      authorizations.push(request.headers.authorization ?? '');
      if (temporaryFailure?.()) {
        response.writeHead(503).end();
        return;
      }
      if (failOn?.(method, key)) {
        response.writeHead(403).end();
        return;
      }
      if (method === 'PUT' && request.headers['content-length'] === undefined) {
        response.writeHead(411).end();
      } else if (method === 'PUT') {
        objects.set(key, {
          bytes: Buffer.concat(chunks).length,
          cacheControl: request.headers['cache-control'],
          contentType: request.headers['content-type'],
        });
        response.writeHead(200).end();
      } else if (method === 'DELETE') {
        objects.delete(key);
        response.writeHead(204).end();
      } else {
        response.writeHead(405).end();
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  settings.bucketUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/bucket`;
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  objects.clear();
  authorizations.length = 0;
  failOn = null;
  temporaryFailure = null;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function streamRequestBodiesLikeNext(): void {
  const nativeFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    if (!(input instanceof Request)) return nativeFetch(input, init);
    const { body, headers, method, signal, url } = input;
    return nativeFetch(url, { ...init, body, headers, method, signal, duplex: 'half' } as RequestInit);
  });
}

async function upload(): Promise<string> {
  const buffer = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#a03050' } }).png().toBuffer();
  return r2ImageStorageProvider.upload({ folder: 'productos', buffer, filename: '../../evil.html', mimeType: 'image/png' });
}

describe('R2ImageStorageProvider.upload', () => {
  it('declares the size of each upload when the framework streams Request bodies', async () => {
    streamRequestBodiesLikeNext();
    await upload();
    expect(objects.size).toBe(4);
  });

  it('retries a temporary R2 failure', async () => {
    let failures = 1;
    temporaryFailure = () => failures-- > 0;
    await upload();
    expect(objects.size).toBe(4);
  });

  it('stores the four files with signed requests and returns the 1600 URL', async () => {
    const url = await upload();
    const match = /^https:\/\/img\.example\.com\/productos\/([0-9a-f-]{36})\/1600\.webp$/.exec(url);
    expect(match).not.toBeNull();
    const prefix = `productos/${match?.[1]}`;

    expect([...objects.keys()].sort()).toEqual(
      ['1600.webp', '400.webp', '800.webp', 'og.jpg'].map((name) => `${prefix}/${name}`),
    );
    for (const [key, object] of objects) {
      expect(object.bytes).toBeGreaterThan(0);
      expect(object.cacheControl).toBe('public, max-age=31536000, immutable');
      expect(object.contentType).toBe(key.endsWith('.jpg') ? 'image/jpeg' : 'image/webp');
    }
    expect(authorizations.every((value) => value.includes('/auto/s3/aws4_request'))).toBe(true);
    expect(r2ImageStorageProvider.isOwnedUrl(url)).toBe(true);
  });

  it('removes what was written and throws when one write fails', async () => {
    failOn = (method, key) => method === 'PUT' && key.endsWith('/800.webp');
    await expect(upload()).rejects.toThrow('403');
    expect(objects.size).toBe(0);
  });

  it('still throws the write error when the cleanup fails too', async () => {
    failOn = (method, key) => method === 'DELETE' || key.endsWith('/800.webp');
    await expect(upload()).rejects.toThrow('PUT');
    expect(console.error).toHaveBeenCalled();
  });
});

describe('R2ImageStorageProvider.delete', () => {
  it('removes the four files', async () => {
    const url = await upload();
    await expect(r2ImageStorageProvider.delete(url)).resolves.toBe(true);
    expect(objects.size).toBe(0);
  });

  it('returns false when R2 fails', async () => {
    const url = await upload();
    failOn = (method) => method === 'DELETE';
    await expect(r2ImageStorageProvider.delete(url)).resolves.toBe(false);
  });

  it('sends nothing for a URL that is not owned', async () => {
    await expect(r2ImageStorageProvider.delete('https://evil.example/productos/a/1600.webp')).resolves.toBe(false);
    await expect(r2ImageStorageProvider.delete('https://img.example.com/productos/../1600.webp')).resolves.toBe(false);
    expect(authorizations).toEqual([]);
  });
});

describe('R2ImageStorageProvider.deleteMany', () => {
  it('deletes owned photos and skips the rest', async () => {
    const url = await upload();
    await expect(r2ImageStorageProvider.deleteMany([url, '/images/a.jpg', ''])).resolves.toBe(true);
    expect(objects.size).toBe(0);
  });
});
