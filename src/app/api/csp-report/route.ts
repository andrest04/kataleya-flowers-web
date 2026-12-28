import { MAX_REPORT_BYTES, sanitizeReport } from './sanitizeReport';

async function readCappedBody(request: Request): Promise<string | null> {
  if (Number(request.headers.get('content-length')) > MAX_REPORT_BYTES) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;

  const decoder = new TextDecoder();
  let size = 0;
  let body = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return body + decoder.decode();
    size += value.byteLength;
    if (size > MAX_REPORT_BYTES) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readCappedBody(request);
    if (body !== null) {
      sanitizeReport(body).forEach((violation) => console.warn('csp-violation', violation));
    }
  } catch {
    console.warn('csp-report: unreadable body');
  }
  return new Response(null, { status: 204 });
}
