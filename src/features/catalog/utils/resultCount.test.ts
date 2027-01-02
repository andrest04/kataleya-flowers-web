import { describe, expect, it } from 'bun:test';

import { formatResultCount, formatShowResultsLabel } from './resultCount';

describe('formatResultCount', () => {
  it('names zero, one and many arrangements', () => {
    expect(formatResultCount(0)).toBe('0 arreglos');
    expect(formatResultCount(1)).toBe('1 arreglo');
    expect(formatResultCount(12)).toBe('12 arreglos');
  });
});

describe('formatShowResultsLabel', () => {
  it('names the count in the button that closes the filter sheet', () => {
    expect(formatShowResultsLabel(0)).toBe('Cerrar (0 arreglos)');
    expect(formatShowResultsLabel(1)).toBe('Ver 1 arreglo');
    expect(formatShowResultsLabel(12)).toBe('Ver 12 arreglos');
  });
});
