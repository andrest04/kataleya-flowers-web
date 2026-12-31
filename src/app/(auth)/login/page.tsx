'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

import PasswordInput from '@/components/ui/PasswordInput';
import type { LoginFailure } from '@/features/admin/actions/auth';
import { clearStaleSessionAction, loginAction } from '@/features/admin/actions/auth';
import { BUSINESS } from '@/lib/constants';

const SERVER_MESSAGE_CODES = new Set<LoginFailure['code']>(['VALIDATION', 'INVALID_CREDENTIALS', 'FORBIDDEN', 'RATE_LIMITED']);

function StaleSessionCleanup() {
  const sessionEnded = useSearchParams().get('session') === 'ended';

  useEffect(() => {
    if (sessionEnded) clearStaleSessionAction().catch(() => undefined);
  }, [sessionEnded]);

  return null;
}

function ForbiddenBanner({ error }: { error: string | null }) {
  const searchParams = useSearchParams();
  const message =
    searchParams.get('error') === 'forbidden'
      ? 'Tu usuario no tiene permisos de administrador.'
      : null;

  const display = error ?? message;
  if (!display) return null;

  return (
    <p id="login-error" role="alert" className="text-sm" style={{ color: 'var(--color-primary)' }}>
      {display}
    </p>
  );
}

function PasswordResetNotice({ hidden }: { hidden: boolean }) {
  const passwordReset = useSearchParams().get('reset') === 'ok';
  if (!passwordReset || hidden) return null;

  return (
    <p role="status" className="text-sm" style={{ color: 'var(--color-dark)' }}>
      Tu contraseña se actualizó. Inicia sesión con la nueva.
    </p>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const result = await loginAction({ email, password });
      if (!result.ok) {
        const safeError =
          result.code && SERVER_MESSAGE_CODES.has(result.code)
            ? result.error
            : 'No se pudo iniciar sesión. Intenta de nuevo.';
        setError(safeError);
        return;
      }
      router.push('/admin');
      router.refresh();
    } catch {
      setError('No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-dvh flex items-center justify-center px-4"
      style={{ background: 'var(--color-cream)' }}
    >
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1
            className="font-serif text-3xl"
            style={{ color: 'var(--color-primary)' }}
          >
            {BUSINESS.name}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--color-muted)' }}>
            Panel de administración
          </p>
        </div>

        <form
          method="post"
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-5 p-8 rounded-2xl"
          style={{
            background: 'var(--color-white)',
            border: '1px solid var(--color-border)',
          }}
        >
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium mb-1.5"
              style={{ color: 'var(--color-dark)' }}
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              spellCheck={false}
              enterKeyHint="next"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'login-error' : undefined}
              className="w-full px-3 py-2.5 rounded-lg text-base md:text-sm outline-none transition-shadow focus:ring-2"
              style={{
                border: '1px solid var(--color-border)',
                background: 'var(--color-cream)',
                color: 'var(--color-dark)',
              }}
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium mb-1.5"
              style={{ color: 'var(--color-dark)' }}
            >
              Contraseña
            </label>
            <PasswordInput
              id="password"
              name="password"
              enterKeyHint="go"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'login-error' : undefined}
              className="w-full px-3 py-2.5 rounded-lg text-base md:text-sm outline-none transition-shadow focus:ring-2"
              style={{
                border: '1px solid var(--color-border)',
                background: 'var(--color-cream)',
                color: 'var(--color-dark)',
              }}
            />
            <div className="mt-2 text-right">
              <Link
                href="/recuperar-contrasena"
                className="hit-area text-sm underline underline-offset-4"
                style={{ color: 'var(--color-primary)' }}
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>
          </div>

          <Suspense fallback={null}>
            <StaleSessionCleanup />
            <PasswordResetNotice hidden={error !== null} />
            <ForbiddenBanner error={error} />
          </Suspense>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg text-sm font-medium transition-opacity disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
            style={{ background: 'var(--color-primary)', color: 'var(--color-white)' }}
          >
            {loading ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
      </div>
    </main>
  );
}
