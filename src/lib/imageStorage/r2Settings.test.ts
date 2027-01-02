import { describe, expect, it } from 'bun:test';

import { readR2Settings } from './r2Settings';

const FULL = {
  R2_ACCOUNT_ID: 'a'.repeat(32),
  R2_ACCESS_KEY_ID: 'key',
  R2_SECRET_ACCESS_KEY: 'top-secret',
  R2_BUCKET: 'kataleya-images',
  R2_PUBLIC_URL: 'https://img.example.com/',
};

describe('readR2Settings', () => {
  it('throws naming every variable when none is set', () => {
    for (const env of [{}, { R2_BUCKET: '', R2_PUBLIC_URL: ' ' }]) {
      for (const name of Object.keys(FULL)) expect(() => readR2Settings(env)).toThrow(name);
    }
  });

  it('builds the endpoint and normalizes the public origin', () => {
    expect(readR2Settings(FULL)).toEqual({
      accessKeyId: 'key',
      secretAccessKey: 'top-secret',
      bucketUrl: `https://${'a'.repeat(32)}.r2.cloudflarestorage.com/kataleya-images`,
      publicOrigin: 'https://img.example.com',
    });
  });

  it.each(Object.keys(FULL))('throws naming %s when only that variable is missing', (name) => {
    expect(() => readR2Settings({ ...FULL, [name]: undefined })).toThrow(name);
  });

  it.each([
    'http://img.example.com',
    'https://user:pass@img.example.com',
    'https://img.example.com/photos',
    'https://img.example.com/?a=1',
    'https://img.example.com/#a',
    'img.example.com',
  ])('rejects the public URL %s', (url) => {
    expect(() => readR2Settings({ ...FULL, R2_PUBLIC_URL: url })).toThrow('R2_PUBLIC_URL');
  });

  it('rejects an account id or bucket that could change the endpoint', () => {
    expect(() => readR2Settings({ ...FULL, R2_ACCOUNT_ID: 'evil.example/' })).toThrow('R2_ACCOUNT_ID');
    expect(() => readR2Settings({ ...FULL, R2_BUCKET: '../other' })).toThrow('R2_BUCKET');
  });

  it('never includes secret values in the error', () => {
    expect(() => readR2Settings({ ...FULL, R2_BUCKET: undefined })).toThrow(/^(?!.*top-secret)/);
  });
});
