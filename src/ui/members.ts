import type { Store } from '../storage/store';

/** メンバー画面。el の中身だけを描画する。名前は textContent で入れる。 */
export function mount(el: HTMLElement, store: Store): void {
  el.textContent = '';
  el.classList.add('members-root');

  const title = document.createElement('h2');
  title.className = 'members-title';
  title.textContent = 'メンバー';

  const form = document.createElement('form');
  form.className = 'members-form';
  form.noValidate = true;

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'members-input';
  input.placeholder = '名前';
  input.autocomplete = 'off';
  input.setAttribute('aria-label', 'メンバーの名前');

  const addBtn = document.createElement('button');
  addBtn.type = 'submit';
  addBtn.className = 'members-btn members-add';
  addBtn.textContent = '追加';

  form.append(input, addBtn);

  const message = document.createElement('p');
  message.className = 'members-message';
  message.setAttribute('role', 'alert');
  message.hidden = true;

  const list = document.createElement('ul');
  list.className = 'members-list';

  el.append(title, form, message, list);

  const showMessage = (text: string) => {
    message.textContent = text;
    message.hidden = text === '';
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (name === '') {
      showMessage('名前を入力してください');
      return;
    }
    if (store.getState().members.some((m) => m.name === name)) {
      showMessage(`「${name}」はすでに追加されています`);
      return;
    }
    store.addMember(name);
    input.value = '';
    showMessage('');
    input.focus();
  });

  input.addEventListener('input', () => showMessage(''));

  const render = () => {
    list.textContent = '';
    const { members } = store.getState();
    if (members.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'members-empty';
      empty.textContent = 'まだメンバーがいません';
      list.append(empty);
      return;
    }
    for (const m of members) {
      const li = document.createElement('li');
      li.className = 'members-item';
      const name = document.createElement('span');
      name.className = 'members-name';
      name.textContent = m.name;
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'members-btn members-delete';
      del.textContent = '削除';
      del.setAttribute('aria-label', '削除');
      del.addEventListener('click', () => {
        const r = store.removeMember(m.id);
        if (!r.ok) showMessage(r.reason);
        else showMessage('');
      });
      li.append(name, del);
      list.append(li);
    }
  };

  store.subscribe(render);
  render();
}
