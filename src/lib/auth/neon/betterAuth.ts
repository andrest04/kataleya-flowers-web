import { betterAuth } from 'better-auth';
import { admin } from 'better-auth/plugins/admin';
import type { Pool } from 'pg';

const SESSION_SECONDS = 7 * 24 * 60 * 60;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 512;
const TIMESTAMPS = { createdAt: 'created_at', updatedAt: 'updated_at' };

export function createBetterAuth({ baseURL, pool, secret }: { baseURL: string; pool: Pool; secret: string }) {
  return betterAuth({
    appName: 'Kataleya Flowers',
    baseURL,
    secret,
    database: pool,
    logger: { disabled: true },
    telemetry: { enabled: false },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      revokeSessionsOnPasswordReset: true,
    },
    user: { modelName: 'auth_users', fields: { ...TIMESTAMPS, emailVerified: 'email_verified' } },
    session: {
      modelName: 'auth_sessions',
      expiresIn: SESSION_SECONDS,
      cookieCache: { enabled: false },
      fields: {
        ...TIMESTAMPS,
        expiresAt: 'expires_at',
        ipAddress: 'ip_address',
        userAgent: 'user_agent',
        userId: 'user_id',
      },
    },
    account: {
      modelName: 'auth_accounts',
      fields: {
        ...TIMESTAMPS,
        accessToken: 'access_token',
        accessTokenExpiresAt: 'access_token_expires_at',
        accountId: 'account_id',
        idToken: 'id_token',
        providerId: 'provider_id',
        refreshToken: 'refresh_token',
        refreshTokenExpiresAt: 'refresh_token_expires_at',
        userId: 'user_id',
      },
    },
    verification: {
      modelName: 'auth_verifications',
      storeIdentifier: 'hashed',
      fields: { ...TIMESTAMPS, expiresAt: 'expires_at' },
    },
    plugins: [
      admin({
        schema: {
          user: { fields: { banExpires: 'ban_expires', banReason: 'ban_reason' } },
          session: { fields: { impersonatedBy: 'impersonated_by' } },
        },
      }),
    ],
  });
}

export type BetterAuth = ReturnType<typeof createBetterAuth>;
