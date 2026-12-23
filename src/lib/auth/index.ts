import { readDatabaseUrl } from '@/lib/database/neon/connection';

import { cookieSessionStore } from './cookieSessionStore';
import { createNeonAuth } from './neon';
import { createAuthService } from './service';
import type { AuthProvider, SessionStore } from './types';

const neonAuth = createNeonAuth(readDatabaseUrl(process.env));

export const authProvider: AuthProvider = neonAuth.provider;
export const administrators = neonAuth.administrators;
export const sessionStore: SessionStore = cookieSessionStore;
export const auth = createAuthService(authProvider, sessionStore);

export { AuthError } from './errors';
export { createAuthService } from './service';
export { SESSION_COOKIE_NAME } from './sessionCookie';
export type {
  AuthAttemptResult,
  AuthLoginResult,
  AuthProvider,
  AuthService,
  AuthSession,
  AuthUser,
  PasswordRecovery,
  PasswordRecoveryResult,
  SessionStore,
} from './types';
