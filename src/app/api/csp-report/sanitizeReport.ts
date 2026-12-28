import { z } from 'zod';

export const MAX_REPORT_BYTES = 32 * 1024;
export const MAX_LOGGED_VIOLATIONS = 10;

const MAX_PATH_LENGTH = 200;
const DIRECTIVE = /^[a-z-]{1,40}$/;
const BLOCKED_KEYWORDS = new Set([
  'blob',
  'data',
  'eval',
  'inline',
  'self',
  'trusted-types-policy',
  'trusted-types-sink',
  'wasm-eval',
]);
const WEB_PROTOCOLS = new Set(['http:', 'https:', 'ws:', 'wss:']);

const text = z.string().optional();

const reportUriSchema = z.object({
  'csp-report': z.object({
    'blocked-uri': text,
    'document-uri': text,
    'effective-directive': text,
    'violated-directive': text,
  }),
});

const reportingApiSchema = z.object({
  type: z.literal('csp-violation'),
  body: z.object({ blockedURL: text, documentURL: text, effectiveDirective: text }),
});

export interface CspViolation {
  directive: string;
  blocked: string;
  path: string;
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function blockedSource(value: string | undefined): string {
  if (!value) return 'unknown';
  if (BLOCKED_KEYWORDS.has(value)) return value;
  const url = parseUrl(value);
  return url && WEB_PROTOCOLS.has(url.protocol) ? url.origin : 'other';
}

function documentPath(value: string | undefined): string {
  const url = value ? parseUrl(value) : null;
  return url && WEB_PROTOCOLS.has(url.protocol) ? url.pathname.slice(0, MAX_PATH_LENGTH) : 'unknown';
}

function toViolation(
  directive: string | undefined,
  blocked: string | undefined,
  document: string | undefined,
): CspViolation[] {
  const name = directive?.split(' ')[0] ?? '';
  if (!DIRECTIVE.test(name)) return [];
  return [{ directive: name, blocked: blockedSource(blocked), path: documentPath(document) }];
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

function violationsFrom(entry: unknown): CspViolation[] {
  const modern = reportingApiSchema.safeParse(entry);
  if (modern.success) {
    const { blockedURL, documentURL, effectiveDirective } = modern.data.body;
    return toViolation(effectiveDirective, blockedURL, documentURL);
  }
  const legacy = reportUriSchema.safeParse(entry);
  if (!legacy.success) return [];
  const report = legacy.data['csp-report'];
  return toViolation(
    report['effective-directive'] ?? report['violated-directive'],
    report['blocked-uri'],
    report['document-uri'],
  );
}

export function sanitizeReport(body: string): CspViolation[] {
  const payload = parseJson(body);
  const entries: unknown[] = Array.isArray(payload) ? payload : [payload];
  return entries.flatMap(violationsFrom).slice(0, MAX_LOGGED_VIOLATIONS);
}
