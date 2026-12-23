import type { DocumentRecord } from '../types';

export type NeonRow = Record<string, unknown>;

function toStoredTimestamp(date: Date): string {
  return date.toISOString().replace('Z', '+00:00');
}

export function toDocumentRecord<T extends DocumentRecord>(row: NeonRow): T {
  const values = Object.entries(row).map(([name, value]) => [
    name,
    value instanceof Date ? toStoredTimestamp(value) : value,
  ]);
  const { created_at: createdAt, updated_at: updatedAt, ...rest } = Object.fromEntries(values) as NeonRow;
  return { ...rest, createdAt, updatedAt } as unknown as T;
}
