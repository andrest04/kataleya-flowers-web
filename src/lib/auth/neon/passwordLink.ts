import { randomBytes } from 'node:crypto';

import type { Pool } from 'pg';

import type { BetterAuth } from './betterAuth.ts';

const HOUR_MS = 60 * 60 * 1000;
const SECRET_BYTES = 32;

export const RECOVERY_LINK_HOURS = 1;
export const INVITATION_LINK_HOURS = 48;

interface PasswordLinkInput {
  auth: BetterAuth;
  pool: Pool;
  userId: string;
  redirectUrl: string;
  hours: number;
}

export async function createPasswordLink({
  auth,
  hours,
  pool,
  redirectUrl,
  userId,
}: PasswordLinkInput): Promise<string> {
  const secret = randomBytes(SECRET_BYTES).toString('base64url');
  await pool.query('DELETE FROM auth_verifications WHERE value = $1 OR expires_at < now()', [userId]);
  const { internalAdapter } = await auth.$context;
  await internalAdapter.createVerificationValue({
    identifier: `reset-password:${secret}`,
    value: userId,
    expiresAt: new Date(Date.now() + hours * HOUR_MS),
  });

  const url = new URL(redirectUrl);
  url.searchParams.set('userId', userId);
  url.searchParams.set('secret', secret);
  return url.toString();
}
