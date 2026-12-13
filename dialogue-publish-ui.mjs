import {connectGitHub, studioIsLive, publishStudio, repository} from './dialogue-github.mjs';
import {sealToken, unlockToken} from './dialogue-token.mjs';

const $ = id => document.getElementById(id);
const pendingKey = 'hell-prom.game-data-studio.pending.1';
const vaultKey = 'hell-prom.dialogue-studio.github-token.1';

export function mountDialoguePublisher({getEdits, acceptPublished}) {
  const dialog = $('publish-dialog');
  const connect = $('connect-github');
  const unlock = $('unlock-github');
  const message = $('publish-message');
  const launch = $('publish-live');
  let vault;
  let connection = null;
  let useNewToken = false;
  let busy = false;
  let count = 0;
  let pending = null;

  try {
    vault = JSON.parse(localStorage.getItem(vaultKey));
  } catch {
    vault = null;
  }

  try {
    pending = JSON.parse(localStorage.getItem(pendingKey));
  } catch {
    pending = null;
  }

  function show(text, state) {
    message.textContent = text;
    message.toggleAttribute('data-error', state === 'error');
    message.toggleAttribute('data-live', state === 'live');
  }

  function render() {
    connect.hidden = Boolean(connection || (vault && !useNewToken));
    unlock.hidden = Boolean(connection || !vault || useNewToken);
    $('github-connected').hidden = !connection;
    $('github-account').textContent = connection ? 'Connected as ' + connection.login : '';
    $('publish-count').textContent = count === 1 ? '1 record ready to publish.' :
      count ? count + ' records ready to publish.' : 'No unpublished edits.';
    $('confirm-publish').disabled = busy || (Boolean(pending) && $('check-live').hidden) || !connection || !count;
    $('forget-token').hidden = !vault && !connection;
    $('forget-token').textContent = connection ? 'Disconnect and forget token' : 'Forget saved token';
    $('close-publish').disabled = busy;
    for (const element of [...connect.elements, ...unlock.elements, $('forget-token')]) element.disabled = busy;
    launch.disabled = busy || !count && !pending;
  }

  function clearFields() {
    connect.elements.namedItem('token').value = '';
    connect.elements.namedItem('passphrase').value = '';
    unlock.elements.namedItem('passphrase').value = '';
  }

  function setVault(value) {
    if (value) localStorage.setItem(vaultKey, JSON.stringify(value));
    else localStorage.removeItem(vaultKey);
    vault = value;
  }

  function setRemember() {
    const remember = connect.elements.namedItem('remember').checked;
    const passphrase = connect.elements.namedItem('passphrase');
    $('save-passphrase').hidden = !remember;
    passphrase.required = remember;
    if (!remember) passphrase.value = '';
  }

  function open() {
    render();
    dialog.showModal();
  }

  async function work(task) {
    if (busy) return;
    busy = true;
    render();
    try {
      await task();
    } catch (error) {
      show(error.message, 'error');
    } finally {
      busy = false;
      render();
    }
  }

  $('github-settings').addEventListener('click', open);
  launch.addEventListener('click', open);
  $('close-publish').addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  dialog.addEventListener('close', clearFields);
  connect.elements.namedItem('remember').addEventListener('change', setRemember);
  $('replace-token').addEventListener('click', () => {
    useNewToken = true;
    clearFields();
    render();
    connect.elements.namedItem('token').focus();
  });
  $('forget-token').addEventListener('click', () => {
    connection = null;
    useNewToken = false;
    clearFields();
    try {
      setVault(null);
      show('Disconnected. The saved token was removed.');
    } catch {
      show('Disconnected. This browser could not remove the saved token.', 'error');
    }
    render();
  });

  connect.addEventListener('submit', event => {
    event.preventDefault();
    const token = connect.elements.namedItem('token').value.trim();
    const remember = connect.elements.namedItem('remember').checked;
    const passphrase = connect.elements.namedItem('passphrase').value;
    clearFields();
    if (!token) {
      show('Paste a GitHub access token to connect.', 'error');
      return;
    }
    void work(async () => {
      show('Connecting to GitHub…');
      const encrypted = remember ? await sealToken(token, passphrase) : null;
      const login = await connectGitHub(token);
      connection = {token, login};
      useNewToken = false;
      try {
        if (encrypted || vault) setVault(encrypted);
        show(remember ? 'Token saved encrypted. Unlock it next time with your passphrase.' : 'Connected for this tab.');
      } catch {
        show('Connected for this tab. Browser storage is unavailable.', 'error');
      }
    });
  });

  unlock.addEventListener('submit', event => {
    event.preventDefault();
    const passphrase = unlock.elements.namedItem('passphrase').value;
    clearFields();
    void work(async () => {
      show('Unlocking the saved token…');
      const token = await unlockToken(vault, passphrase);
      connection = {token, login:await connectGitHub(token)};
      show('Connected to GitHub.');
    });
  });

  async function checkDeployment(release, attempts) {
    $('check-live').hidden = true;
    render();
    for (let attempt = 0; attempt < attempts && pending === release; attempt++) {
      const live = await studioIsLive(release).catch(() => false);
      if (pending !== release) return;
      if (live) {
        acceptPublished(release);
        pending = null;
        try { localStorage.removeItem(pendingKey); } catch {}
        render();
        show('Live on GitHub Pages.', 'live');
        $('github-settings').textContent = 'GitHub · Live';
        return;
      }
      if (attempt + 1 < attempts) await new Promise(resolve => setTimeout(resolve, 3000));
    }
    if (pending === release) {
      show('Committed to main. GitHub Pages has yet to serve this version.');
      $('check-live').hidden = false;
      render();
    }
  }

  $('check-live').addEventListener('click', () => {
    if (pending) void checkDeployment(pending, 4);
  });

  $('confirm-publish').addEventListener('click', () => {
    if (!connection) return;
    const edits = getEdits();
    if (!edits || !count) return;
    void work(async () => {
      const result = await publishStudio(connection.token, edits, {onStep:show});
      pending = {...result,submitted:edits};
      $('github-settings').textContent = 'GitHub';
      const commit = $('publish-commit');
      commit.href = 'https://github.com/' + repository + '/commit/' + result.sha;
      commit.hidden = false;
      try { localStorage.setItem(pendingKey,JSON.stringify(pending)); } catch {}
      show(result.alreadyPublished ? 'Changes are already on main. Checking GitHub Pages…' :
        'Committed to main. Checking GitHub Pages…');
      void checkDeployment(pending, 16);
    });
  });
  if (pending) {
    const commit = $('publish-commit');
    commit.href = 'https://github.com/' + repository + '/commit/' + pending.sha;
    commit.hidden = false;
    show('Committed to main. Checking GitHub Pages…');
    void checkDeployment(pending,4);
  }
  render();

  return total => {
    count = total;
    render();
  };
}
