import type { Store } from '../storage/store';
import type { AppState, Expense } from '../domain/types';

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;

export function mount(el: HTMLElement, store: Store): void {
  el.textContent = '';
  const root = h('div', 'expenses-root');
  el.append(root);

  root.append(h('h2', 'expenses-title', '立て替え'));
  const guide = h('p', 'expenses-guide', '立て替えを入力するには、メンバーを2人以上追加してください。');
  const form = h('form', 'expenses-form');
  form.noValidate = true;
  const list = h('ul', 'expenses-list');
  root.append(guide, form, list);

  // フォーム
  const payerLabel = h('label', 'expenses-label', '払った人');
  const payerSel = h('select', 'expenses-input');
  payerLabel.append(payerSel);

  const amountLabel = h('label', 'expenses-label', '金額(円)');
  const amountInput = h('input', 'expenses-input');
  amountInput.type = 'text';
  amountInput.inputMode = 'numeric';
  amountInput.autocomplete = 'off';
  amountInput.placeholder = '3000';
  amountLabel.append(amountInput);

  const shareSet = h('fieldset', 'expenses-fieldset');
  shareSet.append(h('legend', 'expenses-legend', '誰の分か'));
  const shareBox = h('div', 'expenses-shares');
  shareSet.append(shareBox);

  const noteLabel = h('label', 'expenses-label', 'メモ(任意)');
  const noteInput = h('input', 'expenses-input');
  noteInput.type = 'text';
  noteInput.placeholder = '昼食';
  noteLabel.append(noteInput);

  const error = h('p', 'expenses-error');
  error.setAttribute('role', 'alert');
  const actions = h('div', 'expenses-actions');
  const submit = h('button', 'expenses-btn expenses-btn-primary', '追加');
  submit.type = 'submit';
  const cancel = h('button', 'expenses-btn', 'キャンセル');
  cancel.type = 'button';
  cancel.hidden = true;
  actions.append(submit, cancel);
  form.append(payerLabel, amountLabel, shareSet, noteLabel, error, actions);

  let editingId: string | null = null;
  let payerId = '';
  let shares = new Set<string>();
  let known = new Set<string>();

  function renderForm(state: AppState) {
    const ids = state.members.map((m) => m.id);
    // 新しく増えたメンバーは初期でチェック、消えたメンバーは外す
    for (const id of ids) if (!known.has(id)) shares.add(id);
    shares = new Set([...shares].filter((id) => ids.includes(id)));
    known = new Set(ids);
    if (!ids.includes(payerId)) payerId = ids[0] ?? '';

    payerSel.textContent = '';
    for (const m of state.members) {
      const o = h('option', undefined, m.name);
      o.value = m.id;
      payerSel.append(o);
    }
    payerSel.value = payerId;

    shareBox.textContent = '';
    for (const m of state.members) {
      const lab = h('label', 'expenses-check');
      const cb = h('input');
      cb.type = 'checkbox';
      cb.checked = shares.has(m.id);
      cb.addEventListener('change', () => {
        if (cb.checked) shares.add(m.id);
        else shares.delete(m.id);
      });
      lab.append(cb, h('span', undefined, m.name));
      shareBox.append(lab);
    }

    const enough = state.members.length >= 2;
    guide.hidden = enough;
    form.hidden = !enough;
  }

  function renderList(state: AppState) {
    list.textContent = '';
    const name = (id: string) => state.members.find((m) => m.id === id)?.name ?? '(不明)';
    for (const x of state.expenses) {
      const li = h('li', 'expenses-item');
      const text = h('p', 'expenses-item-text');
      text.textContent =
        `${name(x.payerId)} が ${yen(x.amount)}(${x.shareIds.map(name).join(', ')} の分)` +
        (x.note ? ` ${x.note}` : '');
      const btns = h('div', 'expenses-item-actions');
      const edit = h('button', 'expenses-btn', '編集');
      edit.type = 'button';
      edit.addEventListener('click', () => startEdit(x));
      const del = h('button', 'expenses-btn expenses-btn-danger', '削除');
      del.type = 'button';
      del.addEventListener('click', () => {
        if (editingId === x.id) resetForm();
        store.removeExpense(x.id);
      });
      btns.append(edit, del);
      li.append(text, btns);
      list.append(li);
    }
  }

  function render() {
    const s = store.getState();
    // 編集中の立て替えが消えたら編集をやめる
    if (editingId && !s.expenses.some((x) => x.id === editingId)) resetForm(false);
    renderForm(s);
    renderList(s);
  }

  function resetForm(redraw = true) {
    editingId = null;
    amountInput.value = '';
    noteInput.value = '';
    error.textContent = '';
    submit.textContent = '追加';
    cancel.hidden = true;
    shares = new Set(store.getState().members.map((m) => m.id));
    if (redraw) render();
  }

  function startEdit(x: Expense) {
    editingId = x.id;
    payerId = x.payerId;
    shares = new Set(x.shareIds);
    amountInput.value = String(x.amount);
    noteInput.value = x.note;
    error.textContent = '';
    submit.textContent = '更新';
    cancel.hidden = false;
    renderForm(store.getState());
    form.scrollIntoView?.({ block: 'nearest' });
    amountInput.focus();
  }

  payerSel.addEventListener('change', () => (payerId = payerSel.value));
  cancel.addEventListener('click', () => resetForm());

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const raw = amountInput.value.replace(/[,\s]/g, '').replace(/[０-９]/g, (c) =>
      String.fromCharCode(c.charCodeAt(0) - 0xfee0),
    );
    if (!/^\d+$/.test(raw) || Number(raw) < 1 || !Number.isSafeInteger(Number(raw))) {
      error.textContent = '金額は1円以上の整数で入力してください。';
      return;
    }
    if (shares.size === 0) {
      error.textContent = '誰の分かを1人以上選んでください。';
      return;
    }
    if (!payerId) {
      error.textContent = '払った人を選んでください。';
      return;
    }
    const members = store.getState().members;
    const data = {
      payerId,
      amount: Number(raw),
      shareIds: members.map((m) => m.id).filter((id) => shares.has(id)),
      note: noteInput.value.trim(),
    };
    if (editingId) store.updateExpense(editingId, data);
    else store.addExpense(data);
    resetForm(false);
    render();
  });

  store.subscribe(render);
  render();
}
