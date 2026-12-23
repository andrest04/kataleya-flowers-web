import { NextResponse } from 'next/server';

import { runScheduledBackup } from '@/lib/backup';
import { isCronRequestAllowed } from '@/lib/backup/cronSecret';

export const maxDuration = 300;

const STATUS_CODES = { done: 200, failed: 500, 'in-progress': 409 } as const;

export async function GET(request: Request) {
  if (!isCronRequestAllowed(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const result = await runScheduledBackup();
  return NextResponse.json(result, { status: STATUS_CODES[result.status], headers: { 'Cache-Control': 'no-store' } });
}
