import { settle } from '../domain/settle';
import type { AppState, Transfer } from '../domain/types';
import type { Store } from '../storage/store';

const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function buildText(lines: string[], total: number): string {
  const body = lines.length > 0 ? lines : ['精算するものはありません'];
  return ['【精算結果】', ...body, `合計 ${yen(total)}`].join('\n');
}

export function mount(root: HTMLElement, store: Store): void {
  const render = (state: AppState) => {
    const transfers: Transfer[] = settle(state);
    const names = new Map(state.members.map((m) => [m.id, m.name]));
    const nameOf = (id: string) => names.get(id) ?? '(不明)';
    const total = state.expenses.reduce((sum, x) => sum + x.amount, 0);

    const section = el('div', 'result');
    section.append(el('h2', 'result-title', '精算結果'));
    section.append(el('p', 'result-total', `合計 ${yen(total)}`));

    const lines = transfers.map(
      (t) => `${nameOf(t.fromId)} → ${nameOf(t.toId)} に ${yen(t.amount)}`,
    );

    if (lines.length === 0) {
      section.append(el('p', 'result-empty', '精算するものはありません'));
    } else {
      const ul = el('ul', 'result-list');
      for (const line of lines) ul.append(el('li', 'result-item', line));
      section.append(ul);
    }

    // 1人あたりの収支(settle の結果から導く)
    if (state.members.length > 0) {
      const net = new Map<string, number>(state.members.map((m) => [m.id, 0]));
      for (const t of transfers) {
        net.set(t.toId, (net.get(t.toId) ?? 0) + t.amount);
        net.set(t.fromId, (net.get(t.fromId) ?? 0) - t.amount);
      }
      section.append(el('h3', 'result-subtitle', '1人あたりの収支'));
      const ul = el('ul', 'result-balances');
      for (const m of state.members) {
        const v = net.get(m.id) ?? 0;
        const li = el('li', 'result-balance');
        li.append(el('span', 'result-name', m.name));
        const label =
          v > 0 ? `受け取り ${yen(v)}` : v < 0 ? `支払い ${yen(-v)}` : '±0円';
        li.append(
          el(
            'span',
            `result-amount ${v > 0 ? 'is-receive' : v < 0 ? 'is-pay' : 'is-zero'}`,
            label,
          ),
        );
        ul.append(li);
      }
      section.append(ul);
    }

    // コピー
    const text = buildText(lines, total);
    const button = el('button', 'result-copy', 'テキストをコピー');
    button.type = 'button';
    const fallback = el('div', 'result-fallback');
    const showFallback = () => {
      if (fallback.firstChild) return;
      fallback.append(el('p', 'result-hint', '下のテキストを選択してコピーしてください'));
      const ta = el('textarea', 'result-textarea');
      ta.readOnly = true;
      ta.value = text;
      ta.rows = Math.min(10, text.split('\n').length + 1);
      fallback.append(ta);
      ta.focus();
      ta.select();
    };
    let timer: number | undefined;
    button.addEventListener('click', () => {
      const clip = navigator.clipboard;
      if (!clip || typeof clip.writeText !== 'function') {
        showFallback();
        return;
      }
      clip.writeText(text).then(
        () => {
          button.textContent = 'コピーしました';
          window.clearTimeout(timer);
          timer = window.setTimeout(() => {
            button.textContent = 'テキストをコピー';
          }, 2000);
        },
        showFallback,
      );
    });
    section.append(button, fallback);

    root.replaceChildren(section);
  };

  render(store.getState());
  store.subscribe(render);
}
