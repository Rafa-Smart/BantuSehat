import { describe, expect, it } from 'vitest';
import { loadParityCases } from './parity-fixtures';

describe('parity fixtures loader', () => {
  it('reads the shared contracts/parity folder', () => {
    const cases = loadParityCases('_smoke');
    expect(cases).toHaveLength(1);
    expect(cases[0]?.expected).toEqual(cases[0]?.input);
  });
});
