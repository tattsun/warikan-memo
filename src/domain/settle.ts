import type { AppState, Transfer } from './types';

/**
 * 精算結果(誰が誰にいくら払うか)を返す。
 *
 * - 収支 = 立て替えた額 − 負担分。負担分は expense ごとに shareIds で等分
 * - 端数は shareIds の先頭から1円ずつ配る(毎回同じ結果)
 * - 大きい債務者 → 大きい債権者の順に貪欲に組む。同額は members の並び順(次に初出順)
 * - shareIds が空の expense は無視する
 * - members にいない id(削除済み)も収支に含める(合計を0に保つため)。落ちない
 */
export function settle(state: AppState): Transfer[] {
  const balance = new Map<string, number>();
  const add = (id: string, delta: number) => balance.set(id, (balance.get(id) ?? 0) + delta);

  // 順序を固定するため、members の並びを先に登録する
  for (const m of state.members) add(m.id, 0);

  for (const e of state.expenses) {
    const n = e.shareIds.length;
    if (n === 0) continue;
    add(e.payerId, e.amount);
    const base = Math.floor(e.amount / n);
    const rest = e.amount - base * n;
    e.shareIds.forEach((id, i) => add(id, -(base + (i < rest ? 1 : 0))));
  }

  // Map は挿入順を保つので、sort(安定)の同額タイブレークは登録順になる
  const entries = [...balance].filter(([, v]) => v !== 0);
  const debtors = entries.filter(([, v]) => v < 0).map(([id, v]) => ({ id, left: -v }));
  const creditors = entries.filter(([, v]) => v > 0).map(([id, v]) => ({ id, left: v }));
  debtors.sort((a, b) => b.left - a.left);
  creditors.sort((a, b) => b.left - a.left);

  const transfers: Transfer[] = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const amount = Math.min(debtors[d].left, creditors[c].left);
    transfers.push({ fromId: debtors[d].id, toId: creditors[c].id, amount });
    debtors[d].left -= amount;
    creditors[c].left -= amount;
    if (debtors[d].left === 0) d++;
    if (creditors[c].left === 0) c++;
  }
  return transfers;
}
