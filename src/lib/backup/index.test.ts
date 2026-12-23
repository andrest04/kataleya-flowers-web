import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { EmailMessage } from '@/lib/email';

import { BackupError } from './errors';

const sendBatch = vi.fn();
const runBackup = vi.fn();
const release = vi.fn();
const errors = vi.fn();

vi.mock('@/lib/email', () => ({ emailProvider: { sendBatch } }));
vi.mock('@/lib/database/neon/sharedPool', () => ({ getNeonPool: () => ({ connect: () => Promise.resolve({ release }) }) }));
vi.mock('./runBackup', () => ({ runBackup }));

const { runScheduledBackup } = await import('./index');

const summary = {
  id: 'x', rows: 209, tables: 18, photos: 256, copiedPhotos: 4, storedBytes: 17_000_000, keptBackups: 8, durationMs: 9,
};

function lastEmail(): EmailMessage {
  return (sendBatch.mock.lastCall as [EmailMessage[]])[0][0];
}

beforeEach(() => {
  vi.stubEnv('DATABASE_URL', 'postgresql://user:db-password@db.example/neon');
  vi.stubEnv('R2_ACCOUNT_ID', 'a'.repeat(32));
  for (const name of ['R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BACKUP_ACCESS_KEY_ID', 'R2_BACKUP_SECRET_ACCESS_KEY']) {
    vi.stubEnv(name, 'value');
  }
  vi.stubEnv('R2_BUCKET', 'kataleya-images');
  vi.stubEnv('BACKUP_AGE_RECIPIENT', `age1${'q'.repeat(58)}`);
  vi.stubEnv('RESEND_FROM_EMAIL', 'web@example.com');
  vi.stubEnv('BACKUP_NOTIFY_EMAIL', 'owner@example.com');
  sendBatch.mockReset().mockResolvedValue({ ok: true });
  runBackup.mockReset().mockResolvedValue(summary);
  release.mockReset();
  errors.mockReset();
  vi.spyOn(console, 'error').mockImplementation(errors);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('runScheduledBackup', () => {
  it('reports success with counts and size', async () => {
    expect(await runScheduledBackup()).toEqual({ status: 'done', summary });
    expect(lastEmail()).toMatchObject({ to: ['owner@example.com'], subject: 'Respaldo semanal listo' });
    expect(lastEmail().html).toContain('209 registros');
    expect(lastEmail().html).toContain('16.2 MB');
  });

  it.each([
    ['rejects', () => sendBatch.mockResolvedValue({ ok: false, error: 'owner@example.com refused' })],
    ['throws on', () => sendBatch.mockRejectedValue(new Error('down'))],
    ['has no address for', () => vi.stubEnv('BACKUP_NOTIFY_EMAIL', '')],
  ])('keeps the backup result when the provider %s the email', async (_case, arrange) => {
    arrange();
    expect(await runScheduledBackup()).toMatchObject({ status: 'done' });
    expect(errors).toHaveBeenCalledOnce();
    expect(JSON.stringify(errors.mock.calls)).not.toContain('owner@example.com');
  });

  it('reports a failure without leaking details', async () => {
    runBackup.mockRejectedValue(new Error('row of ana@example.com at postgresql://user:db-password@db'));
    expect(await runScheduledBackup()).toEqual({ status: 'failed' });
    expect(lastEmail().subject).toBe('El respaldo semanal falló');
    const written = `${lastEmail().html} ${JSON.stringify(errors.mock.calls)}`;
    expect(written).not.toMatch(/ana@example\.com|db-password/);
    expect(release).toHaveBeenCalledWith(true);
  });

  it('reports a missing variable before touching the database', async () => {
    vi.stubEnv('R2_BACKUP_ACCESS_KEY_ID', '');
    expect(await runScheduledBackup()).toEqual({ status: 'failed' });
    expect(runBackup).not.toHaveBeenCalled();
    expect(lastEmail().html).toContain('Falta o está mal una clave');
  });

  it('stays quiet when another backup is running', async () => {
    runBackup.mockRejectedValue(new BackupError('IN_PROGRESS', 'Ya hay otro respaldo en marcha.'));
    expect(await runScheduledBackup()).toEqual({ status: 'in-progress' });
    expect(sendBatch).not.toHaveBeenCalled();
  });
});
