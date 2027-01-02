import { describe, expect, it } from 'bun:test';

import { isCrossSiteRequest } from './fetchMetadata';

describe('isCrossSiteRequest', () => {
  it('flags only requests the browser marks as cross-site', () => {
    expect(isCrossSiteRequest(new Headers({ 'sec-fetch-site': 'cross-site' }))).toBe(true);
    for (const site of ['same-origin', 'same-site', 'none']) {
      expect(isCrossSiteRequest(new Headers({ 'sec-fetch-site': site }))).toBe(false);
    }
  });

  it('lets browsers without Fetch Metadata through to the session check', () => {
    expect(isCrossSiteRequest(new Headers())).toBe(false);
  });
});
