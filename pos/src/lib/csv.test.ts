import { describe, it, expect } from 'vitest';
import { toCsv } from './csv';

describe('toCsv', () => {
  it('quotes fields and escapes embedded quotes', () => {
    expect(toCsv([['Taza "Grande"', 'a,b']])).toBe('"Taza ""Grande""","a,b"');
  });

  it('keeps numbers unquoted', () => {
    expect(toCsv([[12.5, -3]])).toBe('12.5,-3');
  });

  it('neutralizes spreadsheet formula injection in text cells', () => {
    expect(toCsv([['=HYPERLINK("x")', '+1', '@cmd']])).toBe('"\'=HYPERLINK(""x"")","\'+1","\'@cmd"');
  });

  it('keeps characters such as # and accents intact', () => {
    expect(toCsv([['Café #1']])).toBe('"Café #1"');
  });

  it('joins rows with CRLF', () => {
    expect(toCsv([['a'], ['b']])).toBe('"a"\r\n"b"');
  });
});
