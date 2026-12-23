import { createHmac, timingSafeEqual } from 'node:crypto';

const SEPARATOR = '.';

function signature(token: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(`admin-session:${token}`).digest();
}

export function signSessionToken(token: string, secret: string): string {
  return `${token}${SEPARATOR}${signature(token, secret).toString('base64url')}`;
}

export function openSessionToken(signed: string, secret: string): string | null {
  const [token, received, ...rest] = signed.split(SEPARATOR);
  if (!token || !received || rest.length > 0) return null;
  const actual = Buffer.from(received, 'base64url');
  const expected = signature(token, secret);
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? token : null;
}
