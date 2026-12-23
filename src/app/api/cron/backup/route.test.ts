import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const runScheduledBackup = vi.fn();
vi.mock('@/lib/backup', () => ({ runScheduledBackup }));

const { GET } = await import('./route');

const SECRET = 's'.repeat(40);

function call(authorization?: string): Promise<Response> {
  return GET(new Request('https://site.example/api/cron/backup', { headers: authorization ? { authorization } : {} }));
}

beforeEach(() => {
  runScheduledBackup.mockReset().mockResolvedValue({ status: 'done', summary: { rows: 1 } });
  vi.stubEnv('CRON_SECRET', SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('GET /api/cron/backup', () => {
  it('runs with the right secret', async () => {
    expect((await call(`Bearer ${SECRET}`)).status).toBe(200);
  });

  it.each([undefined, '', SECRET, `Bearer ${SECRET}x`, 'Bearer ', 'Bearer undefined'])('refuses %s', async (value) => {
    expect((await call(value)).status).toBe(401);
    expect(runScheduledBackup).not.toHaveBeenCalled();
  });

  it.each(['', 'short'])('stays closed when the configured secret is "%s"', async (secret) => {
    vi.stubEnv('CRON_SECRET', secret);
    expect((await call(`Bearer ${secret}`)).status).toBe(401);
    expect(runScheduledBackup).not.toHaveBeenCalled();
  });

  it.each([
    ['failed', 500],
    ['in-progress', 409],
  ])('answers %s with %i', async (status, code) => {
    runScheduledBackup.mockResolvedValue({ status });
    expect((await call(`Bearer ${SECRET}`)).status).toBe(code);
  });
});
