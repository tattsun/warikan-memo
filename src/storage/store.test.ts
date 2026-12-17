import { describe, expect, it } from 'vitest';
import { createStore } from './store';

describe('store', () => {
  it('メンバーを追加できる', () => {
    const s = createStore();
    s.addMember('A');
    expect(s.getState().members).toHaveLength(1);
  });
});
