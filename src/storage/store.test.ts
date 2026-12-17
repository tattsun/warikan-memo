import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore, STORAGE_KEY } from './store';

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const exp = (payerId: string, shareIds: string[]) => ({ payerId, amount: 1000, shareIds, note: 'x' });

describe('store', () => {
  it('メンバーを追加できる', () => {
    const s = createStore();
    const m = s.addMember('A');
    expect(s.getState().members).toEqual([m]);
  });

  it('保存して、作り直すと復元される', () => {
    const s = createStore();
    const a = s.addMember('A');
    const b = s.addMember('B');
    const e = s.addExpense(exp(a.id, [a.id, b.id]));
    s.updateExpense(e.id, { amount: 2000 });
    const s2 = createStore();
    expect(s2.getState()).toEqual(s.getState());
    expect(s2.getState().expenses[0].amount).toBe(2000);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).version).toBe(1);
  });

  it('id は重複しない UUID', () => {
    const s = createStore();
    const a = s.addMember('A');
    const b = s.addMember('B');
    expect(a.id).not.toBe(b.id);
    expect(a.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('subscribe で通知され、解除できる', () => {
    const s = createStore();
    const fn = vi.fn();
    const off = s.subscribe(fn);
    s.addMember('A');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0].members).toHaveLength(1);
    off();
    s.addMember('B');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('立て替えを更新・削除できる。存在しない id は何もしない', () => {
    const s = createStore();
    const a = s.addMember('A');
    const e = s.addExpense(exp(a.id, [a.id]));
    const fn = vi.fn();
    s.subscribe(fn);
    s.updateExpense('none', { amount: 1 });
    s.removeExpense('none');
    expect(fn).not.toHaveBeenCalled();
    s.removeExpense(e.id);
    expect(s.getState().expenses).toEqual([]);
  });

  describe('メンバー削除', () => {
    it('使われていなければ削除できる', () => {
      const s = createStore();
      const a = s.addMember('A');
      expect(s.removeMember(a.id)).toEqual({ ok: true });
      expect(s.getState().members).toEqual([]);
    });

    it('payer / shareIds に使われていると拒否し、状態を変えない', () => {
      const s = createStore();
      const a = s.addMember('A');
      const b = s.addMember('B');
      const c = s.addMember('C');
      s.addExpense(exp(a.id, [b.id]));
      const fn = vi.fn();
      s.subscribe(fn);
      const r1 = s.removeMember(a.id);
      const r2 = s.removeMember(b.id);
      expect(r1.ok).toBe(false);
      expect(r2.ok).toBe(false);
      if (!r1.ok) expect(r1.reason).toContain('A');
      expect(s.getState().members).toHaveLength(3);
      expect(fn).not.toHaveBeenCalled();
      expect(s.removeMember(c.id).ok).toBe(true);
    });
  });

  describe('壊れたデータ', () => {
    it.each([
      ['壊れた JSON', '{oops'],
      ['古い形式(version なし)', JSON.stringify({ members: [], expenses: [] })],
      ['version 違い', JSON.stringify({ version: 0, state: { members: [], expenses: [] } })],
      ['型が違う', JSON.stringify({ version: 1, state: { members: [{ id: 1 }], expenses: [] } })],
      ['null', 'null'],
    ])('%s でも空の状態で起動する', (_n, raw) => {
      localStorage.setItem(STORAGE_KEY, raw);
      const s = createStore();
      expect(s.getState()).toEqual({ members: [], expenses: [] });
      s.addMember('A');
      expect(createStore().getState().members).toHaveLength(1);
    });
  });

  describe('localStorage が使えない', () => {
    it('アクセスで例外でもメモリだけで動く', () => {
      const orig = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')!;
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        get() {
          throw new Error('denied');
        },
      });
      try {
        const s = createStore();
        s.addMember('A');
        expect(s.getState().members).toHaveLength(1);
      } finally {
        Object.defineProperty(globalThis, 'localStorage', orig);
      }
    });

    it('setItem が例外でも落ちない', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('quota');
      });
      const s = createStore();
      expect(() => s.addMember('A')).not.toThrow();
      expect(s.getState().members).toHaveLength(1);
    });
  });
});
