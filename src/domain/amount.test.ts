import { describe, expect, it } from 'vitest';
import { parseAmount } from './amount';

function expectAmountError(input: string | number): void {
  const result = parseAmount(input);
  expect('error' in result).toBe(true);
  if ('error' in result) {
    expect(result.error.trim().length).toBeGreaterThan(0);
    // All user-facing errors must be in Spanish rather than raw English messages.
    expect(result.error).not.toMatch(/\b(invalid|negative|number|ambiguous)\b/i);
  }
}

describe('parseAmount', () => {
  it('accepts valid formatted strings and finite non-negative numbers', () => {
    expect(parseAmount('1.234,56')).toEqual({ amount: 1234.56 });
    expect(parseAmount('1,234.56')).toEqual({ amount: 1234.56 });
    expect(parseAmount('10,5')).toEqual({ amount: 10.5 });
    expect(parseAmount('10.50')).toEqual({ amount: 10.5 });
    expect(parseAmount('$ 10')).toEqual({ amount: 10 });
    expect(parseAmount('$10')).toEqual({ amount: 10 });
    expect(parseAmount('0')).toEqual({ amount: 0 });
    expect(parseAmount(0)).toEqual({ amount: 0 });
    expect(parseAmount(250.75)).toEqual({ amount: 250.75 });
    expect(parseAmount(1500)).toEqual({ amount: 1500 });
  });

  it('rejects ambiguous single-separator amounts with exactly 3 trailing digits', () => {
    expectAmountError('1.500');
    expectAmountError('1,500');
    expectAmountError('$ 1.500');
    expectAmountError('$1,500');
  });

  it('rejects euro and pound currency symbols', () => {
    expectAmountError('€ 10');
    expectAmountError('10€');
    expectAmountError('£ 25.50');
    expectAmountError('£10');
  });

  it('rejects negative and non-numeric inputs with Spanish error messages', () => {
    expectAmountError('-10');
    expectAmountError('-10,5');
    expectAmountError(-5);
    expectAmountError(-0.01);
    expectAmountError('abc');
    expectAmountError('12abc');
    expectAmountError('$');
    expectAmountError('');
    expectAmountError('   ');
    expectAmountError(Number.NaN);
    expectAmountError(Number.POSITIVE_INFINITY);
    expectAmountError(Number.NEGATIVE_INFINITY);
  });
});
