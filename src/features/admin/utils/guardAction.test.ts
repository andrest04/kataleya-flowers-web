import { describe, expect, it } from 'bun:test';

import { CONNECTION_LOST_MESSAGE, guardAction } from './guardAction';

describe('guardAction', () => {
  it('passes the server result through untouched', async () => {
    const result = { success: true, mapsEmbedUrl: 'https://maps.example' };
    await expect(guardAction(() => Promise.resolve(result))).resolves.toBe(result);
  });

  it('turns a rejected action into a failure result', async () => {
    await expect(guardAction(() => Promise.reject(new TypeError('Failed to fetch')))).resolves.toEqual({
      success: false,
      error: CONNECTION_LOST_MESSAGE,
    });
  });

  it('accepts a message for actions that write nothing', async () => {
    await expect(guardAction(() => Promise.reject(new Error('offline')), 'Sin conexión.')).resolves.toEqual({
      success: false,
      error: 'Sin conexión.',
    });
  });
});
