import { describe, expect, it } from 'bun:test';

import { formatPhone } from './formatPhone';

describe('formatPhone', () => {
  it('groups a Peruvian mobile number', () => {
    expect(formatPhone('51987654321')).toBe('+51 987 654 321');
  });

  it('ignores a leading plus and separators', () => {
    expect(formatPhone('+51 987-654-321')).toBe('+51 987 654 321');
  });

  it('keeps other numbers ungrouped', () => {
    expect(formatPhone('12025550123')).toBe('+12025550123');
  });
});
