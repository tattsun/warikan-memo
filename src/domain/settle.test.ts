import { describe, expect, it } from 'vitest';
import { settle } from './settle';
import type { Expense, Member } from './types';

const m = (id: string): Member => ({ id, name: id });
const ex = (payerId: string, amount: number, shareIds: string[], id = 'e'): Expense => ({
  id,
  payerId,
  amount,
  shareIds,
  note: '',
});
const A = m('a'), B = m('b'), C = m('c'), D = m('d');

describe('settle', () => {
  it('空の状態では支払いなし', () => {
    expect(settle({ members: [], expenses: [] })).toEqual([]);
  });

  it('2人: 割り勘', () => {
    expect(settle({ members: [A, B], expenses: [ex('a', 1000, ['a', 'b'])] })).toEqual([
      { fromId: 'b', toId: 'a', amount: 500 },
    ]);
  });

  it('3人以上: 1人が立て替え', () => {
    expect(settle({ members: [A, B, C], expenses: [ex('a', 3000, ['a', 'b', 'c'])] })).toEqual([
      { fromId: 'b', toId: 'a', amount: 1000 },
      { fromId: 'c', toId: 'a', amount: 1000 },
    ]);
  });

  it('一部の人だけの分(立て替えた本人を含まない)', () => {
    expect(settle({ members: [A, B, C], expenses: [ex('a', 1000, ['b', 'c'])] })).toEqual([
      { fromId: 'b', toId: 'a', amount: 500 },
      { fromId: 'c', toId: 'a', amount: 500 },
    ]);
  });

  it('端数は shareIds の先頭から1円ずつ', () => {
    // 100円を3人: a=34, b=33, c=33 の負担。a が払った → b,c が33ずつ
    expect(settle({ members: [A, B, C], expenses: [ex('a', 100, ['a', 'b', 'c'])] })).toEqual([
      { fromId: 'b', toId: 'a', amount: 33 },
      { fromId: 'c', toId: 'a', amount: 33 },
    ]);
    // shareIds の並びを変えると端数を負担する人が変わる(b が34)
    expect(settle({ members: [A, B, C], expenses: [ex('a', 100, ['b', 'a', 'c'])] })).toEqual([
      { fromId: 'b', toId: 'a', amount: 34 },
      { fromId: 'c', toId: 'a', amount: 33 },
    ]);
  });

  it('端数があっても合計が一致し、毎回同じ結果', () => {
    const state = { members: [A, B, C, D], expenses: [ex('a', 1001, ['a', 'b', 'c', 'd'])] };
    const r = settle(state);
    expect(r).toEqual(settle(state));
    expect(r.reduce((s, t) => s + t.amount, 0)).toBe(1001 - 251); // a の負担は251
  });

  it('全員ゼロ(各自が自分の分だけ払った)', () => {
    expect(
      settle({
        members: [A, B],
        expenses: [ex('a', 500, ['a'], 'e1'), ex('b', 700, ['b'], 'e2')],
      }),
    ).toEqual([]);
  });

  it('1人が全部立て替え', () => {
    expect(
      settle({
        members: [A, B, C],
        expenses: [ex('c', 600, ['a', 'b', 'c'], 'e1'), ex('c', 300, ['a', 'b', 'c'], 'e2')],
      }),
    ).toEqual([
      { fromId: 'a', toId: 'c', amount: 300 },
      { fromId: 'b', toId: 'c', amount: 300 },
    ]);
  });

  it('金額0は無視される', () => {
    expect(settle({ members: [A, B], expenses: [ex('a', 0, ['a', 'b'])] })).toEqual([]);
  });

  it('巡回する貸し借りが相殺される', () => {
    expect(
      settle({
        members: [A, B, C],
        expenses: [ex('a', 100, ['b'], 'e1'), ex('b', 100, ['c'], 'e2'), ex('c', 100, ['a'], 'e3')],
      }),
    ).toEqual([]);
  });

  it('送金回数が少なくなる(大きい債務者 → 大きい債権者)', () => {
    // a:+600, b:+200, c:-500, d:-300
    const r = settle({
      members: [A, B, C, D],
      expenses: [ex('a', 600, ['c']), ex('b', 200, ['d'], 'e2'), ex('a', 0, ['a'], 'e3'), ex('c', 0, ['a'], 'e4'), ex('d', 0, ['a'], 'e5'), ex('a', 100, ['c'], 'e6'), ex('b', 100, ['d'], 'e7')],
    });
    expect(r).toEqual([
      { fromId: 'c', toId: 'a', amount: 700 },
      { fromId: 'd', toId: 'b', amount: 300 },
    ]);
  });

  it('1人の債務者が複数の債権者に払う', () => {
    expect(
      settle({
        members: [A, B, C],
        expenses: [ex('a', 300, ['c'], 'e1'), ex('b', 100, ['c'], 'e2')],
      }),
    ).toEqual([
      { fromId: 'c', toId: 'a', amount: 300 },
      { fromId: 'c', toId: 'b', amount: 100 },
    ]);
  });

  it('削除済みメンバーが残っていても落ちない', () => {
    const r = settle({ members: [A], expenses: [ex('a', 1000, ['a', 'ghost'])] });
    expect(r).toEqual([{ fromId: 'ghost', toId: 'a', amount: 500 }]);
  });

  it('shareIds が空の expense は無視する', () => {
    expect(settle({ members: [A, B], expenses: [ex('a', 1000, [])] })).toEqual([]);
  });
});
