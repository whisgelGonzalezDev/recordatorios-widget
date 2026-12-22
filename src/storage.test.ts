import { describe, expect, it } from 'vitest';
import { emptyData } from './domain/items';
import { DataError, parseData } from './storage';

describe('parseData', () => {
  it('returns emptyData when raw is null', () => {
    expect(parseData(null)).toEqual(emptyData());
  });

  it('parses valid AppData with version 1', () => {
    const sample = {
      ...emptyData(),
      lastDailyDate: '2026-12-22',
    };

    expect(parseData(JSON.stringify(sample))).toEqual(sample);
  });

  it('throws DataError on truncated or malformed JSON', () => {
    expect(() => parseData('{"version":1,"items":[')).toThrow(DataError);
    expect(() => parseData('not-json')).toThrow(DataError);
  });

  it('throws DataError when version 1 is missing or different', () => {
    expect(() => parseData('{}')).toThrow(DataError);
    expect(() => parseData('{"version":2,"items":[]}')).toThrow(DataError);
    expect(() => parseData('null')).toThrow(DataError);
  });
});
