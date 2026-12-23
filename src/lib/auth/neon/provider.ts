import { APIError } from 'better-auth/api';
import type { Pool } from 'pg';

import type { AuthLoginResult, AuthProvider, AuthUser, PasswordRecoveryResult } from '../types.ts';
import { IS_ENABLED_ADMIN } from './activeAdmin.ts';
import type { SendPasswordEmail } from './administratorDirectory.ts';
import type { BetterAuth } from './betterAuth.ts';
import { recoveryEmail } from './emails.ts';
import { createPasswordLink, RECOVERY_LINK_HOURS } from './passwordLink.ts';
import { openSessionToken, signSessionToken } from './sessionToken.ts';

const INVALID_LINK_CODES = new Set(['INVALID_TOKEN', 'USER_NOT_FOUND']);
const WEAK_PASSWORD_CODES = new Set(['PASSWORD_TOO_LONG', 'PASSWORD_TOO_SHORT']);

const INVALID_LINK_FAILURE: PasswordRecoveryResult = {
  ok: false,
  code: 'INVALID_LINK',
  message: 'El enlace no es válido o ya venció. Solicita uno nuevo.',
};

export interface NeonAuthProviderDependencies {
  auth: BetterAuth;
  pool: Pool;
  secret: string;
  sendEmail: SendPasswordEmail;
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : 'unknown';
}

function apiErrorCode(error: unknown): string | null {
  return error instanceof APIError ? String(error.body?.code ?? '') : null;
}

class NeonAuthProvider implements AuthProvider {
  private readonly deps: NeonAuthProviderDependencies;

  constructor(deps: NeonAuthProviderDependencies) {
    this.deps = deps;
  }

  async login(email: string, password: string): Promise<AuthLoginResult> {
    const { auth, pool, secret } = this.deps;
    try {
      const { token, user } = await auth.api.signInEmail({ body: { email: email.toLowerCase(), password } });
      await pool.query('DELETE FROM auth_sessions WHERE expires_at < now()');
      const { rows } = await pool.query<{ expires_at: Date }>(
        'SELECT expires_at FROM auth_sessions WHERE token = $1',
        [token],
      );
      const session = rows.at(0);
      if (!session) throw new Error('Session was not stored.');
      return {
        ok: true,
        userId: user.id,
        session: { secret: signSessionToken(token, secret), expiresAt: session.expires_at.toISOString() },
      };
    } catch (error) {
      const code = apiErrorCode(error);
      if (code === 'INVALID_EMAIL_OR_PASSWORD' || code === 'BANNED_USER') {
        return {
          ok: false,
          code: 'INVALID_CREDENTIALS',
          message: 'Credenciales incorrectas. Intenta de nuevo.',
        };
      }
      console.error('[auth] login error:', errorName(error));
      return { ok: false, code: 'INTERNAL', message: 'No se pudo iniciar sesión. Intenta de nuevo.' };
    }
  }

  async logout(sessionSecret: string): Promise<boolean> {
    const token = openSessionToken(sessionSecret, this.deps.secret);
    if (!token) return true;
    try {
      await this.deps.pool.query('DELETE FROM auth_sessions WHERE token = $1', [token]);
      return true;
    } catch (error) {
      console.error('[auth] logout error:', errorName(error));
      return false;
    }
  }

  async getCurrentUser(sessionSecret: string): Promise<AuthUser | null> {
    const token = openSessionToken(sessionSecret, this.deps.secret);
    if (!token) return null;
    const { rows } = await this.deps.pool.query<AuthUser>(
      `SELECT u.id, u.email FROM auth_sessions s JOIN auth_users u ON u.id = s.user_id
       WHERE s.token = $1 AND s.expires_at > now()`,
      [token],
    );
    return rows.at(0) ?? null;
  }

  async isAdmin(userId: string): Promise<boolean> {
    try {
      const { rowCount } = await this.deps.pool.query(
        `SELECT 1 FROM auth_users u WHERE u.id = $1 AND ${IS_ENABLED_ADMIN}`,
        [userId],
      );
      return rowCount === 1;
    } catch (error) {
      console.error('[auth] isAdmin error:', errorName(error));
      return false;
    }
  }

  async requestPasswordRecovery(email: string, redirectUrl: string): Promise<void> {
    const { auth, pool, sendEmail } = this.deps;
    try {
      const { rows } = await pool.query<{ id: string; name: string; email: string }>(
        `SELECT u.id, u.name, u.email FROM auth_users u WHERE u.email = $1 AND ${IS_ENABLED_ADMIN}`,
        [email.toLowerCase()],
      );
      const user = rows.at(0);
      if (!user) return;
      const url = await createPasswordLink({
        auth,
        pool,
        redirectUrl,
        userId: user.id,
        hours: RECOVERY_LINK_HOURS,
      });
      if (!(await sendEmail(user.email, recoveryEmail(user.name, url)))) {
        console.error('[auth] password recovery email was not sent');
      }
    } catch (error) {
      console.error('[auth] password recovery request failed:', errorName(error));
    }
  }

  async completePasswordRecovery(
    userId: string,
    secret: string,
    password: string,
  ): Promise<PasswordRecoveryResult> {
    const { auth, pool } = this.deps;
    try {
      const { internalAdapter } = await auth.$context;
      const link = await internalAdapter.findVerificationValue(`reset-password:${secret}`);
      if (link?.value !== userId || !(await this.isAdmin(userId))) return INVALID_LINK_FAILURE;

      await auth.api.resetPassword({ body: { newPassword: password, token: secret } });
      await pool.query('DELETE FROM auth_verifications WHERE value = $1', [userId]);
      return { ok: true };
    } catch (error) {
      const code = apiErrorCode(error) ?? '';
      if (INVALID_LINK_CODES.has(code)) return INVALID_LINK_FAILURE;
      if (WEAK_PASSWORD_CODES.has(code)) {
        return { ok: false, code: 'WEAK_PASSWORD', message: 'Elige otra contraseña, con entre 8 y 256 caracteres.' };
      }
      console.error('[auth] password recovery update failed:', errorName(error));
      return { ok: false, code: 'INTERNAL', message: 'No se pudo cambiar la contraseña. Intenta de nuevo.' };
    }
  }
}

export function createNeonAuthProvider(deps: NeonAuthProviderDependencies): AuthProvider {
  return new NeonAuthProvider(deps);
}
