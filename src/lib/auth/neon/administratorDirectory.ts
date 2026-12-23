import { APIError } from 'better-auth/api';
import type { Pool, PoolClient } from 'pg';

import { type Administrator, type AdministratorDirectory, AdministratorError } from '../administrators.ts';
import { HAS_PASSWORD, IS_ENABLED_ADMIN } from './activeAdmin.ts';
import type { BetterAuth } from './betterAuth.ts';
import { invitationEmail, type PasswordEmail } from './emails.ts';
import { createPasswordLink, INVITATION_LINK_HOURS } from './passwordLink.ts';

const REMOVAL_LOCK_KEY = 7_254_012;
const UNIQUE_VIOLATION = '23505';

export type SendPasswordEmail = (to: string, email: PasswordEmail) => Promise<boolean>;

export interface AdministratorDirectoryDependencies {
  auth: BetterAuth;
  pool: Pool;
  sendEmail: SendPasswordEmail;
}

function isDuplicateEmail(error: unknown): boolean {
  if (error instanceof APIError) return String(error.body?.code ?? '').startsWith('USER_ALREADY_EXISTS');
  return error instanceof Error && 'code' in error && error.code === UNIQUE_VIOLATION;
}

async function assertRemovable(client: PoolClient, actorId: string, userId: string): Promise<void> {
  const { rows } = await client.query<{ id: string; active: boolean }>(
    `SELECT u.id, ${HAS_PASSWORD} AS active FROM auth_users u WHERE ${IS_ENABLED_ADMIN}`,
  );
  const activeIds = rows.filter((row) => row.active).map((row) => row.id);
  if (!activeIds.includes(actorId)) throw new AdministratorError('FORBIDDEN');
  if (actorId === userId) throw new AdministratorError('OWN_ACCESS');
  if (!rows.some((row) => row.id === userId)) throw new AdministratorError('NOT_FOUND');
}

export function createAdministratorDirectory({
  auth,
  pool,
  sendEmail,
}: AdministratorDirectoryDependencies): AdministratorDirectory {
  async function sendInvitation(
    user: { id: string; name: string; email: string },
    redirectUrl: string,
  ): Promise<boolean> {
    try {
      const url = await createPasswordLink({
        auth,
        pool,
        redirectUrl,
        userId: user.id,
        hours: INVITATION_LINK_HOURS,
      });
      return await sendEmail(user.email, invitationEmail(user.name, url));
    } catch (error) {
      console.error('[auth] invitation email failed:', error instanceof Error ? error.name : 'unknown');
      return false;
    }
  }

  return {
    async list() {
      const { rows } = await pool.query<Administrator>(
        `SELECT u.id, u.name, u.email, CASE WHEN ${HAS_PASSWORD} THEN 'active' ELSE 'pending' END AS status
         FROM auth_users u WHERE ${IS_ENABLED_ADMIN} ORDER BY u.created_at, u.id`,
      );
      return rows;
    },

    async invite({ email, name, redirectUrl }) {
      try {
        const { user } = await auth.api.createUser({ body: { email: email.toLowerCase(), name, role: 'admin' } });
        return { emailSent: await sendInvitation(user, redirectUrl) };
      } catch (error) {
        if (isDuplicateEmail(error)) throw new AdministratorError('DUPLICATE_EMAIL');
        throw error;
      }
    },

    async resendInvitation({ redirectUrl, userId }) {
      const { rows } = await pool.query<{ id: string; name: string; email: string; active: boolean }>(
        `SELECT u.id, u.name, u.email, ${HAS_PASSWORD} AS active
         FROM auth_users u WHERE u.id = $1 AND ${IS_ENABLED_ADMIN}`,
        [userId],
      );
      const user = rows.at(0);
      if (!user) throw new AdministratorError('NOT_FOUND');
      if (user.active) throw new AdministratorError('ALREADY_ACTIVE');
      return { emailSent: await sendInvitation(user, redirectUrl) };
    },

    async removeAccess({ actorId, userId }) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock($1)', [REMOVAL_LOCK_KEY]);
        await assertRemovable(client, actorId, userId);
        await client.query('DELETE FROM auth_verifications WHERE value = $1', [userId]);
        await client.query('DELETE FROM auth_users WHERE id = $1', [userId]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
