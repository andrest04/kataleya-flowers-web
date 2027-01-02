import { randomUUID } from 'node:crypto';

import { getMigrations } from 'better-auth/db/migration';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'bun:test';
import type { Pool } from 'pg';

import { withVerifiedTls } from '@/lib/database/neon/connection';
import { createNeonPool } from '@/lib/database/neon/pool';

import type { AdministratorDirectory } from '../administrators';
import type { AuthProvider } from '../types';
import { createAdministratorDirectory } from './administratorDirectory';
import { type BetterAuth, createBetterAuth } from './betterAuth';
import type { PasswordEmail } from './emails';
import { createNeonAuthProvider } from './provider';

const SECRET = 'integration-secret-'.repeat(3);
const REDIRECT = 'https://example.com/restablecer-contrasena';
const PASSWORD = 'Tulipanes!Rojos82';
const run = `it-${randomUUID().slice(0, 8)}`;
const address = (name: string) => `${run}-${name}@example.com`;

let pool: Pool;
let auth: BetterAuth;
let provider: AuthProvider;
let directory: AdministratorDirectory;
let deliver = true;
const outbox: { to: string; email: PasswordEmail }[] = [];

function lastLink(to: string): { userId: string; secret: string } {
  const html = outbox.findLast((message) => message.to === to)?.email.html ?? '';
  const href = /href="([^"]+)"/.exec(html)?.[1].replaceAll('&amp;', '&');
  const { searchParams } = new URL(href ?? 'missing:');
  return { userId: searchParams.get('userId') ?? '', secret: searchParams.get('secret') ?? '' };
}

async function activate(name: string) {
  const email = address(name);
  await directory.invite({ name, email, redirectUrl: REDIRECT });
  const { secret, userId } = lastLink(email);
  expect(await provider.completePasswordRecovery(userId, secret, PASSWORD)).toEqual({ ok: true });
  return { email, userId };
}

async function signIn(email: string, password = PASSWORD): Promise<string> {
  const result = await provider.login(email, password);
  if (!result.ok) throw new Error(result.code);
  return result.session.secret;
}

beforeAll(() => {
  const url = process.env.NEON_TEST_DATABASE_URL;
  if (!url) throw new Error('NEON_TEST_DATABASE_URL is required. Never point it at production.');
  pool = createNeonPool(withVerifiedTls(url));
  auth = createBetterAuth({ baseURL: 'https://example.com', pool, secret: SECRET });
  const sendEmail = (to: string, email: PasswordEmail) => {
    if (deliver) outbox.push({ to, email });
    return Promise.resolve(deliver);
  };
  provider = createNeonAuthProvider({ auth, pool, secret: SECRET, sendEmail });
  directory = createAdministratorDirectory({ auth, pool, sendEmail });
});

afterEach(async () => {
  deliver = true;
  outbox.length = 0;
  await pool.query('DELETE FROM auth_verifications WHERE value IN (SELECT id FROM auth_users WHERE email LIKE $1)', [
    `${run}%`,
  ]);
  await pool.query('DELETE FROM auth_users WHERE email LIKE $1', [`${run}%`]);
  vi.restoreAllMocks();
});

afterAll(() => pool.end());

describe('schema', () => {
  it('has every table and column better-auth expects', async () => {
    const { toBeAdded, toBeCreated } = await getMigrations(auth.options);
    expect(toBeCreated).toEqual([]);
    expect(toBeAdded).toEqual([]);
  });
});

describe('sign in', () => {
  it('refuses public sign-up', async () => {
    await expect(
      auth.api.signUpEmail({ body: { name: 'Intruso', email: address('intruso'), password: PASSWORD } }),
    ).rejects.toMatchObject({ body: { code: 'EMAIL_PASSWORD_SIGN_UP_DISABLED' } });
  });

  it('gives the same answer for a wrong password, an unknown email and a pending invitation', async () => {
    const { email } = await activate('ana');
    await directory.invite({ name: 'Pendiente', email: address('pendiente'), redirectUrl: REDIRECT });
    const attempts = await Promise.all([
      provider.login(email, 'otra-clave'),
      provider.login(address('nadie'), PASSWORD),
      provider.login(address('pendiente'), PASSWORD),
    ]);
    expect(new Set(attempts.map((attempt) => JSON.stringify(attempt))).size).toBe(1);
    expect(attempts[0]).toMatchObject({ ok: false, code: 'INVALID_CREDENTIALS' });
  });

  it('opens, reads and closes a session', async () => {
    const { email, userId } = await activate('ana');
    const session = await signIn(email.toUpperCase());
    expect(await provider.getCurrentUser(session)).toEqual({ id: userId, email });
    const { rows } = await pool.query<{ token: string }>('SELECT token FROM auth_sessions WHERE user_id = $1', [userId]);
    expect(await provider.getCurrentUser(rows[0].token)).toBeNull();
    expect(await provider.logout(session)).toBe(true);
    expect(await provider.getCurrentUser(session)).toBeNull();
  });

  it('ignores expired sessions and checks role and ban on every call', async () => {
    const { email, userId } = await activate('ana');
    const session = await signIn(email);
    await pool.query('UPDATE auth_users SET banned = true WHERE id = $1', [userId]);
    expect(await provider.isAdmin(userId)).toBe(false);
    expect(await provider.login(email, PASSWORD)).toMatchObject({ ok: false, code: 'INVALID_CREDENTIALS' });
    await pool.query("UPDATE auth_users SET banned = false, role = 'user' WHERE id = $1", [userId]);
    expect(await provider.isAdmin(userId)).toBe(false);
    await pool.query("UPDATE auth_sessions SET expires_at = now() - interval '1 second' WHERE user_id = $1", [userId]);
    expect(await provider.getCurrentUser(session)).toBeNull();
  });
});

describe('password links', () => {
  it('stores no usable secret and works once', async () => {
    const { email, userId } = await activate('ana');
    const before = await signIn(email);
    await provider.requestPasswordRecovery(email, REDIRECT);
    const link = lastLink(email);
    const { rows } = await pool.query<{ identifier: string }>(
      'SELECT identifier FROM auth_verifications WHERE value = $1',
      [userId],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].identifier).not.toContain(link.secret);

    const attempts = await Promise.all([
      provider.completePasswordRecovery(userId, link.secret, 'Nueva!Clave2026'),
      provider.completePasswordRecovery(userId, link.secret, 'Nueva!Clave2026'),
    ]);
    expect(attempts.filter((attempt) => attempt.ok)).toHaveLength(1);
    expect(await provider.completePasswordRecovery(userId, link.secret, PASSWORD)).toMatchObject({
      code: 'INVALID_LINK',
    });
    expect(await provider.getCurrentUser(before)).toBeNull();
    expect(await provider.login(email, PASSWORD)).toMatchObject({ ok: false });
    await signIn(email, 'Nueva!Clave2026');
  });

  it('refuses expired, replaced and foreign links', async () => {
    const ana = await activate('ana');
    const eva = await activate('eva');
    await provider.requestPasswordRecovery(ana.email, REDIRECT);
    const replaced = lastLink(ana.email);
    await provider.requestPasswordRecovery(ana.email, REDIRECT);
    const current = lastLink(ana.email);
    const invalid = { ok: false, code: 'INVALID_LINK' };
    expect(await provider.completePasswordRecovery(ana.userId, replaced.secret, PASSWORD)).toMatchObject(invalid);
    expect(await provider.completePasswordRecovery(eva.userId, current.secret, PASSWORD)).toMatchObject(invalid);
    await pool.query("UPDATE auth_verifications SET expires_at = now() - interval '1 second' WHERE value = $1", [
      ana.userId,
    ]);
    expect(await provider.completePasswordRecovery(ana.userId, current.secret, PASSWORD)).toMatchObject(invalid);
  });

  it('sends nothing to unknown or non-admin accounts', async () => {
    const { email, userId } = await activate('ana');
    await pool.query("UPDATE auth_users SET role = 'user' WHERE id = $1", [userId]);
    outbox.length = 0;
    await provider.requestPasswordRecovery(email, REDIRECT);
    await provider.requestPasswordRecovery(address('nadie'), REDIRECT);
    expect(outbox).toEqual([]);
  });
});

describe('administrators', () => {
  it('invites, lists, resends and rejects duplicates', async () => {
    const email = address('eva');
    expect(await directory.invite({ name: 'Eva', email, redirectUrl: REDIRECT })).toEqual({ emailSent: true });
    const first = lastLink(email);
    expect(await directory.list()).toContainEqual({ id: first.userId, name: 'Eva', email, status: 'pending' });
    await expect(directory.invite({ name: 'Eva', email, redirectUrl: REDIRECT })).rejects.toMatchObject({
      code: 'DUPLICATE_EMAIL',
    });
    await directory.resendInvitation({ userId: first.userId, redirectUrl: REDIRECT });
    const second = lastLink(email);
    expect(await provider.completePasswordRecovery(first.userId, first.secret, PASSWORD)).toMatchObject({ ok: false });
    expect(await provider.completePasswordRecovery(second.userId, second.secret, PASSWORD)).toEqual({ ok: true });
    await expect(
      directory.resendInvitation({ userId: first.userId, redirectUrl: REDIRECT }),
    ).rejects.toMatchObject({ code: 'ALREADY_ACTIVE' });
  });

  it('creates one account when the same email is invited twice at once', async () => {
    const input = { name: 'Eva', email: address('eva'), redirectUrl: REDIRECT };
    const results = await Promise.allSettled([directory.invite(input), directory.invite(input)]);
    const rejected = results.filter((result) => result.status === 'rejected');
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toMatchObject({ code: 'DUPLICATE_EMAIL' });
  });

  it('keeps the invitation when the email fails, so it can be resent', async () => {
    deliver = false;
    const email = address('eva');
    expect(await directory.invite({ name: 'Eva', email, redirectUrl: REDIRECT })).toEqual({ emailSent: false });
    deliver = true;
    const pending = (await directory.list()).find((administrator) => administrator.email === email);
    expect(pending?.status).toBe('pending');
    expect(await directory.resendInvitation({ userId: pending?.id ?? '', redirectUrl: REDIRECT })).toEqual({
      emailSent: true,
    });
  });

  it('removes access and ends the session at once', async () => {
    const ana = await activate('ana');
    const eva = await activate('eva');
    const session = await signIn(eva.email);
    await provider.requestPasswordRecovery(eva.email, REDIRECT);
    const link = lastLink(eva.email);
    await directory.removeAccess({ actorId: ana.userId, userId: eva.userId });
    expect(await provider.getCurrentUser(session)).toBeNull();
    expect(await provider.isAdmin(eva.userId)).toBe(false);
    expect(await provider.completePasswordRecovery(eva.userId, link.secret, PASSWORD)).toMatchObject({ ok: false });
    await expect(directory.removeAccess({ actorId: ana.userId, userId: eva.userId })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('refuses removing yourself and removals by a pending administrator', async () => {
    const ana = await activate('ana');
    await expect(directory.removeAccess({ actorId: ana.userId, userId: ana.userId })).rejects.toMatchObject({
      code: 'OWN_ACCESS',
    });
    const email = address('eva');
    await directory.invite({ name: 'Eva', email, redirectUrl: REDIRECT });
    await expect(
      directory.removeAccess({ actorId: lastLink(email).userId, userId: ana.userId }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('leaves exactly one when two administrators remove each other at once', async () => {
    const ana = await activate('ana');
    const eva = await activate('eva');
    const results = await Promise.allSettled([
      directory.removeAccess({ actorId: ana.userId, userId: eva.userId }),
      directory.removeAccess({ actorId: eva.userId, userId: ana.userId }),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const { rows } = await pool.query('SELECT 1 FROM auth_users WHERE id = ANY($1)', [[ana.userId, eva.userId]]);
    expect(rows).toHaveLength(1);
  });
});
