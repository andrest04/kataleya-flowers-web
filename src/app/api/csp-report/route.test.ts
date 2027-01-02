import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';

import * as route from './route';
import { MAX_REPORT_BYTES } from './sanitizeReport';

const report = JSON.stringify({
  'csp-report': { 'document-uri': 'https://shop.example/a?q=1', 'effective-directive': 'img-src' },
});

function post(body: string): Promise<Response> {
  return route.POST(new Request('https://shop.example/api/csp-report', { method: 'POST', body }));
}

describe('POST /api/csp-report', () => {
  const warn = vi.fn();

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(warn);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    warn.mockReset();
  });

  it('logs the sanitised violation and answers 204', async () => {
    expect((await post(report)).status).toBe(204);
    expect(warn).toHaveBeenCalledExactlyOnceWith('csp-violation', {
      directive: 'img-src',
      blocked: 'unknown',
      path: '/a',
    });
  });

  it('answers 204 and logs nothing for oversized or malformed bodies', async () => {
    const oversized = report + ' '.repeat(MAX_REPORT_BYTES);
    for (const body of [oversized, 'nope']) {
      expect((await post(body)).status).toBe(204);
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it('only handles POST', () => {
    expect(Object.keys(route)).toEqual(['POST']);
  });
});
