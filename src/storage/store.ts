import type { AppState, Expense, Member } from '../domain/types';

/** 追加時は id を store が採番する */
export type NewExpense = Omit<Expense, 'id'>;

/** メンバー削除の結果。立て替えに使われているメンバーは拒否される。 */
export type RemoveMemberResult = { ok: true } | { ok: false; reason: string };

export interface Store {
  getState(): AppState;
  /** 状態が変わるたびに呼ばれる。戻り値は購読解除関数。 */
  subscribe(listener: (state: AppState) => void): () => void;
  /** 名前から Member を作って追加し、それを返す */
  addMember(name: string): Member;
  /** 立て替え(payer または shareIds)に使われているメンバーは削除せず {ok:false, reason} を返す */
  removeMember(id: string): RemoveMemberResult;
  addExpense(expense: NewExpense): Expense;
  /** id が一致する立て替えを patch で更新する。存在しなければ何もしない */
  updateExpense(id: string, patch: Partial<NewExpense>): void;
  removeExpense(id: string): void;
}

/** スタブ: WM-3 で localStorage 永続化つきに実装する。 */
export function createStore(): Store {
  let state: AppState = { members: [], expenses: [] };
  const listeners = new Set<(s: AppState) => void>();
  const emit = () => listeners.forEach((l) => l(state));
  let seq = 0;
  const nextId = () => `stub-${++seq}`;

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    addMember(name) {
      const m: Member = { id: nextId(), name };
      state = { ...state, members: [...state.members, m] };
      emit();
      return m;
    },
    removeMember(id) {
      state = { ...state, members: state.members.filter((m) => m.id !== id) };
      emit();
      return { ok: true };
    },
    addExpense(e) {
      const x: Expense = { ...e, id: nextId() };
      state = { ...state, expenses: [...state.expenses, x] };
      emit();
      return x;
    },
    updateExpense(id, patch) {
      state = {
        ...state,
        expenses: state.expenses.map((x) => (x.id === id ? { ...x, ...patch } : x)),
      };
      emit();
    },
    removeExpense(id) {
      state = { ...state, expenses: state.expenses.filter((x) => x.id !== id) };
      emit();
    },
  };
}
