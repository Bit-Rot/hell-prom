import { Session, initial } from './session.mjs';
import {
  snapshot,
  decode,
  encode,
  sessionKey,
  libraryKey,
  maxBytes,
  readSession,
  saveSession,
} from './storage.mjs';
import { room, fresh, roomLayout } from './scenarios.mjs';
import { tabs, shell } from './view.mjs';

export function mount({ original, mode, replace, ready, exit }) {
  const root = document.createElement('div');
  root.id = 'chamber';
  root.innerHTML = shell();
  const find = (s) => root.querySelector(s);
  const panel = find('aside'),
    content = find('.tc-content'),
    toggle = find('.tc-toggle'),
    alert = find('.tc-alert');
  let atStation = false,
    tab = 'Launch',
    library = new Map(),
    timer;
  function note(message) {
    clearTimeout(timer);
    alert.textContent = message;
    timer = setTimeout(() => (alert.textContent = ''), 4400);
  }
  let session;
  try {
    const text = mode === 'resume' && sessionStorage.getItem(sessionKey);
    if (text) {
      const { value, checkpoint } = readSession(text);
      session = new Session(value, checkpoint);
    }
  } catch {
    note('Could not resume the previous session.');
  }
  session ??= new Session(initial(original, mode === 'copy'));
  try {
    library = new Map(JSON.parse(localStorage.getItem(libraryKey) ?? '[]'));
  } catch {
    note('Could not load saved presets.');
  }
  function save(run) {
    try {
      sessionStorage.setItem(sessionKey, saveSession(run, session));
    } catch {
      note('Temporary session · browser storage unavailable');
    }
  }
  function filter(query = '', group = atStation || '') {
    for (const el of content.querySelectorAll('[data-filter]'))
      el.hidden = !!(
        (group && el.dataset.filter !== group) ||
        !el.textContent.toLowerCase().includes(query.toLowerCase())
      );
    for (const el of content.querySelectorAll('h4')) {
      if (tab === 'Launch') el.hidden = !el.nextElementSibling.querySelector('[data-filter]:not([hidden])');
    }
  }
  function paint(reset = false) {
    const { mode, run } = session.value;
    document.body.classList.toggle('test-room', mode === 'room');
    find('small').textContent = mode === 'copy' ? 'Run copy' : 'Sandbox';
    find('[data-cmd=undo]').disabled = !session.history.length;
    if (panel.hidden) return;
    const scroll = reset ? 0 : content.scrollTop;
    const opened = new Set([...content.querySelectorAll('details[open]')].map((el) => el.dataset.open));
    const query = !reset && find('.tc-search')?.value;
    for (const el of root.querySelectorAll('nav button'))
      el.setAttribute('aria-pressed', String(el.dataset.arg === tab));
    content.innerHTML = tabs[tab](run, [...library.keys()], original.status === 'playing');
    for (const el of content.querySelectorAll('details')) el.open = opened.has(el.dataset.open);
    if (find('.tc-search')) {
      find('.tc-search').value = query || '';
      filter(query || '');
    }
    content.scrollTop = scroll;
  }
  function display(open, selected = tab) {
    if (!open || selected !== 'Launch') atStation = false;
    panel.hidden = !open;
    toggle.hidden = open;
    tab = selected;
    if (open) paint(true);
  }
  function commit(old, next, action) {
    const run = session.commit(old, next, action);
    paint();
    return run;
  }
  function update(reset = true, refresh = true) {
    const { run, mode } = session.value;
    replace(run, reset, mode === 'room' ? roomLayout : null);
    save(run);
    if (refresh) paint();
  }
  function store() {
    localStorage.setItem(libraryKey, JSON.stringify([...library]));
    paint();
  }
  function unique(name) {
    let n = name,
      i = 2;
    while (library.has(n)) n = name + ' ' + i++;
    return n;
  }
  function launch(id) {
    const animate = !!atStation;
    session.launch(id);
    display(false);
    update(!animate);
  }
  function station(value) {
    atStation = value;
    if (value === 'shop') return launch(value);
    display(true, 'Launch');
    find('.tc-search').focus();
  }
  function command(cmd, arg, refresh) {
    if (cmd === 'dock') return root.classList.toggle('left');
    if (cmd === 'toggle') return display(panel.hidden);
    if (cmd === 'tab') {
      atStation = false;
      return display(true, arg);
    }
    if (cmd === 'search') {
      atStation = false;
      display(true, 'Launch');
      find('.tc-search').focus();
      return;
    }
    if (cmd === 'import') return find('input[type=file]').click();
    if (cmd === 'export') {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([encode(session.value)], { type: 'application/json' }));
      link.download = 'challenge-scenario.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      return;
    }
    if (cmd === 'save') {
      const name = find('#tc-name').value.trim();
      if (!name) throw Error('Enter a preset name.');
      library.set(unique(name), encode(session.value));
      store();
      note('Preset saved');
      return;
    }
    if (cmd === 'duplicate') {
      library.set(unique(arg), library.get(arg));
      return store();
    }
    if (cmd === 'delete') {
      if (confirm('Delete ' + arg + '?')) {
        library.delete(arg);
        store();
      }
      return;
    }
    if (!ready()) throw Error('Wait for the current animation.');
    switch (cmd) {
      case 'exit':
        return exit();
      case 'room':
        session.load(snapshot(room(session.value.run)));
        display(false);
        break;
      case 'copy':
        session.load(initial(original, true));
        display(false);
        break;
      case 'launch':
        return launch(arg);
      case 'preset':
        session.load(snapshot(fresh(arg)));
        display(true, 'Launch');
        break;
      case 'load':
        session.load(decode(library.get(arg)));
        break;
      case 'undo':
        session.undo();
        break;
      case 'checkpoint':
        session.load(session.value);
        note('Restart point saved');
        break;
      case 'retry':
        session.retry();
        break;
      case 'fresh':
        session.retry(crypto.getRandomValues(new Uint32Array(1))[0].toString(36));
        break;
      default:
        session.modify(cmd, arg);
        return update(cmd === 'act', refresh);
    }
    update();
  }
  function attempt(cmd, arg, refresh = true) {
    try {
      command(cmd, arg, refresh);
    } catch (e) {
      note(e.message);
      paint();
    }
  }
  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-cmd]');
    if (el) attempt(el.dataset.cmd, el.dataset.arg);
  });
  root.addEventListener('input', (e) => {
    if (e.target.matches('.tc-search')) filter(e.target.value);
  });
  root.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.type === 'file') {
      try {
        const file = el.files[0];
        if (!file) return;
        if (file.size > maxBytes) throw Error('File is too large.');
        const value = decode(await file.text());
        if (!root.isConnected || !ready()) return;
        session.load(value);
        update();
        note('Imported · save to keep this preset');
      } catch (e) {
        note(e.message);
      }
      el.value = '';
    } else if (el.dataset.field) {
      if (!el.reportValidity()) return;
      // On blur, preserve the next click or tab destination. Numeric and seed
      // changes affect values only, so sync dependent fields in place.
      const inline = el.type === 'number' || el.type === 'text';
      attempt(el.dataset.field, el.type === 'checkbox' ? el.checked : el.value, !inline);
      if (inline) {
        const draft = document.createElement('template');
        draft.innerHTML = tabs[tab](session.value.run);
        for (const field of draft.content.querySelectorAll('input[type=number]')) {
          const current = find('[data-field="' + field.dataset.field + '"]');
          if (current) current.value = field.value;
        }
        find('[data-cmd=undo]').disabled = !session.history.length;
      }
    }
  });
  function keyboard(e) {
    const input = e.target.matches('input,textarea,select');
    const mod = e.ctrlKey || e.metaKey;
    let cmd;
    if (e.key === 'F3') cmd = 'toggle';
    else if (e.key === 'F4' && !e.altKey) cmd = e.shiftKey ? 'fresh' : 'retry';
    else if (mod && e.key.toLowerCase() === 'k') cmd = 'search';
    else if (mod && !input && e.key.toLowerCase() === 'z') cmd = 'undo';
    else if (e.key === 'Escape' && !panel.hidden) cmd = 'toggle';
    if (cmd) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) attempt(cmd);
      return;
    }
    if (e.key === 'Enter' && e.target.matches('.tc-search') && tab === 'Launch') {
      content.querySelector('[data-cmd=launch]:not([hidden])')?.click();
    } else if (e.key === 'Enter' && e.target.matches('input')) e.target.blur();
  }
  document.addEventListener('keydown', keyboard, true);
  document.body.append(root);
  display(mode === 'room');
  return {
    exit,
    commit,
    update,
    save,
    station,
    display,
    dispose() {
      clearTimeout(timer);
      document.removeEventListener('keydown', keyboard, true);
      root.remove();
      document.body.classList.remove('test-room');
      try {
        sessionStorage.removeItem(sessionKey);
      } catch {}
    },
  };
}
