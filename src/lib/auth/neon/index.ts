import 'server-only';

import { randomUUID } from 'node:crypto';

import { getNeonPool } from '@/lib/database/neon/sharedPool';
import { emailProvider } from '@/lib/email';

import type { AdministratorDirectory } from '../administrators';
import { buildRecoveryUrl } from '../recoveryUrl';
import type { AuthProvider } from '../types';
import { createAdministratorDirectory, type SendPasswordEmail } from './administratorDirectory';
import { createBetterAuth } from './betterAuth';
import { createNeonAuthProvider } from './provider';
import { readAuthSecret } from './secret';

const EMAIL_ADDRESS = /[^\s<>"'()]+@[^\s<>"'()]+/g;

const sendEmail: SendPasswordEmail = async (to, { html, subject }) => {
  const from = process.env.RESEND_FROM_EMAIL;
  if (!from) {
    console.error('[auth] RESEND_FROM_EMAIL is not configured');
    return false;
  }
  const result = await emailProvider.sendBatch([
    { from, to: [to], subject, html, headers: { 'X-Entity-Ref-ID': randomUUID() } },
  ]);
  if (!result.ok) {
    console.error('[auth] email provider rejected the message:', result.error.replace(EMAIL_ADDRESS, '<email>'));
  }
  return result.ok;
};

export function createNeonAuth(connectionString: string): {
  provider: AuthProvider;
  administrators: AdministratorDirectory;
} {
  const secret = readAuthSecret(process.env);
  const pool = getNeonPool(connectionString);
  const auth = createBetterAuth({ baseURL: new URL(buildRecoveryUrl()).origin, pool, secret });
  return {
    provider: createNeonAuthProvider({ auth, pool, secret, sendEmail }),
    administrators: createAdministratorDirectory({ auth, pool, sendEmail }),
  };
}
