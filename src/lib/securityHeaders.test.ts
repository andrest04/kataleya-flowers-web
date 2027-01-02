import { describe, expect, it } from 'bun:test';

import { buildSecurityHeaders, SAME_ORIGIN_RESOURCE_SOURCE } from './securityHeaders';

function headers(r2PublicUrl?: string): Record<string, string> {
  return Object.fromEntries(buildSecurityHeaders(r2PublicUrl).map(({ key, value }) => [key, value]));
}

describe('buildSecurityHeaders', () => {
  it('enforces the directives that need no nonce', () => {
    expect(headers()['Content-Security-Policy']).toBe(
      "frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; report-to csp-endpoint; report-uri /api/csp-report",
    );
  });

  it('reports the full policy to the report endpoint without upgrade-insecure-requests', () => {
    const { 'Content-Security-Policy-Report-Only': policy, 'Reporting-Endpoints': endpoints } = headers();
    expect(endpoints).toBe('csp-endpoint="/api/csp-report"');
    expect(policy).toContain('report-to csp-endpoint');
    expect(policy).toContain('report-uri /api/csp-report');
    expect(policy).toContain("frame-src 'self' https://www.google.com");
    expect(policy).toContain('https://va.vercel-scripts.com');
    expect(policy).not.toContain('upgrade-insecure-requests');
    expect(policy).not.toContain('nonce-');
  });

  it('isolates the opener and keeps the previous headers', () => {
    const all = headers();
    expect(all['Cross-Origin-Opener-Policy']).toBe('same-origin-allow-popups');
    expect(all['X-Frame-Options']).toBe('DENY');
    expect(all['X-Content-Type-Options']).toBe('nosniff');
    expect(all['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(all['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains; preload');
    expect(all['Permissions-Policy']).toContain('camera=()');
    expect(all['Permissions-Policy']).not.toContain('interest-cohort');
  });

  it('keeps shareable images out of the same-origin resource policy', () => {
    const source = new RegExp(`^${SAME_ORIGIN_RESOURCE_SOURCE}$`);
    for (const path of ['/', '/catalogo', '/login', '/api/images/source']) expect(source.test(path)).toBe(true);
    for (const path of ['/_next/image', '/opengraph-image', '/images/hero.jpg', '/favicon.ico']) {
      expect(source.test(path)).toBe(false);
    }
  });

  it('allows images only from an https R2 origin', () => {
    const policy = (url: string) => headers(url)['Content-Security-Policy-Report-Only'];
    expect(policy('https://img.example.com/')).toContain('https://img.example.com ');
    expect(policy('http://img.example.com')).not.toContain('img.example.com');
    expect(policy('not a url')).not.toContain('not a url');
  });
});
