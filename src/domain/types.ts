/** 金額はすべて円の整数。 */
export type Member = { id: string; name: string };

export type Expense = {
  id: string;
  /** 立て替えた人(Member.id) */
  payerId: string;
  /** 円の整数 */
  amount: number;
  /** 誰の分か(Member.id の配列。立て替えた本人を含んでもよい) */
  shareIds: string[];
  note: string;
};

export type AppState = { members: Member[]; expenses: Expense[] };

/** fromId が toId に amount 円を払う */
export type Transfer = { fromId: string; toId: string; amount: number };
