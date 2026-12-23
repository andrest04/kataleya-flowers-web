import { readDataProvider } from '@/lib/database/dataProvider';

import type { AdministratorDirectory } from './administrators';
import { appwriteAuthProvider } from './appwriteProvider';
import { cookieSessionStore } from './cookieSessionStore';
import { createNeonAuth } from './neon';
import { createAuthService } from './service';
import type { AuthProvider, SessionStore } from './types';

function selectAuth(): { provider: AuthProvider; administrators: AdministratorDirectory | null } {
  const dataProvider = readDataProvider(process.env);
  return dataProvider.name === 'neon'
    ? createNeonAuth(dataProvider.connectionString)
    : { provider: appwriteAuthProvider, administrators: null };
}

const selected = selectAuth();

export const authProvider: AuthProvider = selected.provider;
export const administrators: AdministratorDirectory | null = selected.administrators;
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
