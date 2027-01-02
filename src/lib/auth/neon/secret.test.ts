import { describe, expect, it } from 'bun:test';

import { readAuthSecret } from './secret';
import { openSessionToken, signSessionToken } from './sessionToken';

const SECRET = 's'.repeat(32);

describe('readAuthSecret', () => {
  it('requires a long secret', () => {
    expect(() => readAuthSecret({})).toThrow('BETTER_AUTH_SECRET is required');
    expect(() => readAuthSecret({ BETTER_AUTH_SECRET: 'short' })).toThrow('at least 32');
    expect(readAuthSecret({ BETTER_AUTH_SECRET: ` ${SECRET} ` })).toBe(SECRET);
  });
});

describe('session token', () => {
  it('opens only tokens signed with the same secret', () => {
    const signed = signSessionToken('token', SECRET);
    expect(openSessionToken(signed, SECRET)).toBe('token');
    expect(openSessionToken(signed, 'x'.repeat(32))).toBeNull();
    expect(openSessionToken(signed.replace('token', 'other'), SECRET)).toBeNull();
  });

  it.each(['', 'token', 'token.', '.abc', 'a.b.c'])('rejects %j', (value) => {
    expect(openSessionToken(value, SECRET)).toBeNull();
  });
});
