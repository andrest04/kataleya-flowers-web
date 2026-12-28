const CSP_REPORT_PATH = '/api/csp-report';

const REPORT_GROUP = 'csp-endpoint';

const BASE_HEADERS = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), interest-cohort=(), browsing-topics=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
];

const ENFORCED_CSP = ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"].join(
  '; ',
);

function httpsOrigin(url: string | undefined): string {
  const trimmed = url?.trim();
  if (!trimmed) return '';
  try {
    const { origin, protocol } = new URL(trimmed);
    return protocol === 'https:' ? origin : '';
  } catch {
    return '';
  }
}

function reportOnlyCsp(imageOrigin: string): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://va.vercel-scripts.com https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${imageOrigin} https://*.google-analytics.com https://www.googletagmanager.com`,
    "font-src 'self' data:",
    "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
    "frame-src 'self' https://www.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `report-to ${REPORT_GROUP}`,
    `report-uri ${CSP_REPORT_PATH}`,
  ].join('; ');
}

export function buildSecurityHeaders(r2PublicUrl: string | undefined): { key: string; value: string }[] {
  return [
    ...BASE_HEADERS,
    { key: 'Reporting-Endpoints', value: `${REPORT_GROUP}="${CSP_REPORT_PATH}"` },
    { key: 'Content-Security-Policy', value: ENFORCED_CSP },
    { key: 'Content-Security-Policy-Report-Only', value: reportOnlyCsp(httpsOrigin(r2PublicUrl)) },
  ];
}
