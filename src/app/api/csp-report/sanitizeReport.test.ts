import { describe, expect, it } from 'bun:test';

import { MAX_LOGGED_VIOLATIONS, sanitizeReport } from './sanitizeReport';

const legacy = (report: Record<string, unknown>) => JSON.stringify({ 'csp-report': report });

describe('sanitizeReport', () => {
  it('keeps directive, blocked origin and document path from a report-uri body', () => {
    const body = legacy({
      'document-uri': 'https://shop.example/buscar?q=secreto#x',
      'effective-directive': 'script-src-elem',
      'blocked-uri': 'https://evil.example/a.js?token=1',
      'script-sample': 'alert(1)',
      referrer: 'https://other.example/?email=a@b.c',
    });
    expect(sanitizeReport(body)).toEqual([
      { directive: 'script-src-elem', blocked: 'https://evil.example', path: '/buscar' },
    ]);
  });

  it('reads Reporting API batches and ignores other report types', () => {
    const body = JSON.stringify([
      {
        type: 'csp-violation',
        body: { documentURL: 'https://shop.example/?q=1', effectiveDirective: 'img-src', blockedURL: 'data' },
      },
      { type: 'deprecation', body: { id: 'x' } },
    ]);
    expect(sanitizeReport(body)).toEqual([{ directive: 'img-src', blocked: 'data', path: '/' }]);
  });

  it('replaces values that are not a directive, keyword, origin or URL', () => {
    const body = legacy({
      'document-uri': 'not a url',
      'violated-directive': "script-src 'self'",
      'blocked-uri': 'user@example.com\nforged',
    });
    expect(sanitizeReport(body)).toEqual([{ directive: 'script-src', blocked: 'other', path: 'unknown' }]);
  });

  it('returns nothing for malformed input', () => {
    for (const body of ['', '{', 'null', '42', '{"a":1}', '[1,2]', legacy({})]) {
      expect(sanitizeReport(body)).toEqual([]);
    }
  });

  it('limits how many violations one request can log', () => {
    const entry = { type: 'csp-violation', body: { documentURL: 'https://a.example/', effectiveDirective: 'img-src' } };
    expect(sanitizeReport(JSON.stringify(Array(50).fill(entry)))).toHaveLength(MAX_LOGGED_VIOLATIONS);
  });
});
