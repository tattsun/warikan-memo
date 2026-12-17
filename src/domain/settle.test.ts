import { describe, expect, it } from 'vitest';
import { settle } from './settle';

describe('settle', () => {
  it('空の状態では支払いなし', () => {
    expect(settle({ members: [], expenses: [] })).toEqual([]);
  });
});
