import 'server-only';

import { randomUUID } from 'node:crypto';

import { readDatabaseUrl } from '@/lib/database/neon/connection';
import { getNeonPool } from '@/lib/database/neon/sharedPool';
import { emailProvider } from '@/lib/email';

import { type BackupEmail, backupFailedEmail, backupSucceededEmail } from './emails';
import { BackupError } from './errors';
import { createObjectStore } from './objectStore';
import { type BackupSummary, runBackup } from './runBackup';
import { readBackupBucket, readBackupRecipient, readPhotoBucket } from './settings';

export type ScheduledBackupResult = { status: 'done'; summary: BackupSummary } | { status: 'failed' | 'in-progress' };

async function notify({ html, subject }: BackupEmail): Promise<void> {
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  const to = process.env.BACKUP_NOTIFY_EMAIL?.trim();
  if (!from || !to) {
    console.error('[backup] RESEND_FROM_EMAIL or BACKUP_NOTIFY_EMAIL is not configured');
    return;
  }
  try {
    const result = await emailProvider.sendBatch([
      { from, to: [to], subject, html, headers: { 'X-Entity-Ref-ID': randomUUID() } },
    ]);
    if (!result.ok) console.error('[backup] the notification email was rejected');
  } catch {
    console.error('[backup] the notification email could not be sent');
  }
}

async function backUp(): Promise<BackupSummary> {
  const recipient = readBackupRecipient(process.env);
  const photos = readPhotoBucket(process.env);
  const backups = readBackupBucket(process.env);
  const client = await getNeonPool(readDatabaseUrl(process.env)).connect();
  let broken = true;
  try {
    const summary = await runBackup({
      client,
      recipient,
      source: createObjectStore(photos.bucketUrl, photos.credentials),
      target: createObjectStore(backups.bucketUrl, backups.credentials),
    });
    broken = false;
    return summary;
  } finally {
    client.release(broken);
  }
}

function describeForLogs(error: unknown): string {
  if (error instanceof BackupError) return `${error.code}: ${error.message}`;
  if (!(error instanceof Error)) return 'unknown error';
  return 'code' in error ? `${error.name} ${String(error.code)}` : error.name;
}

export async function runScheduledBackup(): Promise<ScheduledBackupResult> {
  try {
    const summary = await backUp();
    await notify(backupSucceededEmail(summary));
    return { status: 'done', summary };
  } catch (error) {
    if (error instanceof BackupError && error.code === 'IN_PROGRESS') return { status: 'in-progress' };
    console.error('[backup] failed', describeForLogs(error));
    await notify(backupFailedEmail(error instanceof BackupError ? error.code : 'UNKNOWN'));
    return { status: 'failed' };
  }
}
