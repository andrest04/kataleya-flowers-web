export function isCrossSiteRequest(headers: Headers): boolean {
  return headers.get('sec-fetch-site') === 'cross-site';
}
