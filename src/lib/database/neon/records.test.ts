import { describe, expect, it } from 'bun:test';

import { toDocumentRecord } from './records';

describe('toDocumentRecord', () => {
  it('keeps the timestamp format used by the repositories', () => {
    const record = toDocumentRecord({
      id: 'a',
      created_at: new Date('2026-06-12T21:27:00.740Z'),
      updated_at: new Date('2026-06-13T00:00:00.000Z'),
      starts_at: null,
      ends_at: new Date('2026-12-31T05:00:00.000Z'),
      images: ['x'],
      price: 299.9,
    });
    expect(record).toEqual<unknown>({
      id: 'a',
      createdAt: '2026-06-12T21:27:00.740+00:00',
      updatedAt: '2026-06-13T00:00:00.000+00:00',
      starts_at: null,
      ends_at: '2026-12-31T05:00:00.000+00:00',
      images: ['x'],
      price: 299.9,
    });
  });
});
