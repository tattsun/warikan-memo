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

export const STORAGE_KEY = 'warikan-memo';
const VERSION = 1;

const isStr = (v: unknown): v is string => typeof v === 'string';

function getStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** 保存データを検証して AppState にする。形式が違えば null。 */
function parse(raw: string | null): AppState | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw);
    if (!d || d.version !== VERSION || !d.state) return null;
    const { members, expenses } = d.state;
    if (!Array.isArray(members) || !Array.isArray(expenses)) return null;
    const ms: Member[] = [];
    for (const m of members) {
      if (!m || !isStr(m.id) || !isStr(m.name)) return null;
      ms.push({ id: m.id, name: m.name });
    }
    const es: Expense[] = [];
    for (const e of expenses) {
      if (
        !e ||
        !isStr(e.id) ||
        !isStr(e.payerId) ||
        !Number.isInteger(e.amount) ||
        !Array.isArray(e.shareIds) ||
        !e.shareIds.every(isStr) ||
        !isStr(e.note)
      )
        return null;
      es.push({ id: e.id, payerId: e.payerId, amount: e.amount, shareIds: [...e.shareIds], note: e.note });
    }
    return { members: ms, expenses: es };
  } catch {
    return null;
  }
}

function load(): AppState {
  try {
    return parse(getStorage()?.getItem(STORAGE_KEY) ?? null) ?? { members: [], expenses: [] };
  } catch {
    return { members: [], expenses: [] };
  }
}

function save(state: AppState): void {
  try {
    getStorage()?.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, state }));
  } catch {
    // 容量超過・無効化などでも落とさず、メモリだけで動き続ける
  }
}

export function createStore(): Store {
  let state: AppState = load();
  const listeners = new Set<(s: AppState) => void>();
  const set = (next: AppState) => {
    state = next;
    save(state);
    listeners.forEach((l) => l(state));
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    addMember(name) {
      const m: Member = { id: crypto.randomUUID(), name };
      set({ ...state, members: [...state.members, m] });
      return m;
    },
    removeMember(id) {
      const m = state.members.find((x) => x.id === id);
      if (!m) return { ok: true };
      if (state.expenses.some((e) => e.payerId === id || e.shareIds.includes(id))) {
        return {
          ok: false,
          reason: `${m.name}さんは立て替えに使われているため削除できません。先に該当の立て替えを削除してください。`,
        };
      }
      set({ ...state, members: state.members.filter((x) => x.id !== id) });
      return { ok: true };
    },
    addExpense(e) {
      const x: Expense = { ...e, shareIds: [...e.shareIds], id: crypto.randomUUID() };
      set({ ...state, expenses: [...state.expenses, x] });
      return x;
    },
    updateExpense(id, patch) {
      if (!state.expenses.some((x) => x.id === id)) return;
      set({
        ...state,
        expenses: state.expenses.map((x) => (x.id === id ? { ...x, ...patch, id } : x)),
      });
    },
    removeExpense(id) {
      if (!state.expenses.some((x) => x.id === id)) return;
      set({ ...state, expenses: state.expenses.filter((x) => x.id !== id) });
    },
  };
}
