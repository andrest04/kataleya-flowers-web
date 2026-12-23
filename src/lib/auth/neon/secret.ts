const MIN_SECRET_LENGTH = 32;

export function readAuthSecret(env: Record<string, string | undefined>): string {
  const secret = env.BETTER_AUTH_SECRET?.trim() ?? '';
  if (!secret) throw new Error('BETTER_AUTH_SECRET is required.');
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`BETTER_AUTH_SECRET must have at least ${MIN_SECRET_LENGTH} characters.`);
  }
  return secret;
}
