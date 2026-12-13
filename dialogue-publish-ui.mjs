import {connectGitHub, studioIsLive, publishStudio, repository} from './dialogue-github.mjs';

const $ = id => document.getElementById(id);
const pendingKey = 'hell-prom.game-data-studio.pending.1';
const legacyTokenKey = 'hell-prom.dialogue-studio.github-token.1';

export function mountDialoguePublisher({getEdits, acceptPublished}) {
  const dialog = $('publish-dialog');
  const connect = $('connect-github');
  const tokenInput = connect.elements.namedItem('token');
  const message = $('publish-message');
  const launch = $('publish-live');
  let connection = null;
  let hasLegacyToken = false;
  let busy = false;
  let count = 0;
  let pending = null;

  try { hasLegacyToken = localStorage.getItem(legacyTokenKey) !== null; } catch {}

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
    connect.hidden = Boolean(connection);
    $('github-connected').hidden = !connection;
    $('github-account').textContent = connection ? 'Connected as ' + connection.login : '';
    $('publish-count').textContent = count === 1 ? '1 record ready to publish.' :
      count ? count + ' records ready to publish.' : 'No unpublished edits.';
    $('confirm-publish').disabled = busy || (Boolean(pending) && $('check-live').hidden) || !connection || !count;
    $('disconnect-github').hidden = !connection;
    $('forget-token').hidden = !hasLegacyToken;
    for (const element of [...connect.elements,$('disconnect-github'),$('forget-token'),$('close-publish')]) {
      element.disabled = busy;
    }
    launch.disabled = busy || !count && !pending;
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
  dialog.addEventListener('close', () => { tokenInput.value = ''; });
  $('disconnect-github').addEventListener('click', () => {
    connection = null;
    show('Disconnected from GitHub.');
    render();
    tokenInput.focus();
  });
  $('forget-token').addEventListener('click', () => {
    try {
      localStorage.removeItem(legacyTokenKey);
      hasLegacyToken = false;
      show('Previously saved token removed from this browser.');
      render();
    } catch {
      show('This browser could not remove the saved token.', 'error');
    }
  });

  connect.addEventListener('submit', event => {
    event.preventDefault();
    const token = tokenInput.value.trim();
    tokenInput.value = '';
    if (!token) {
      show('Paste a GitHub access token to connect.', 'error');
      return;
    }
    void work(async () => {
      show('Connecting to GitHub…');
      connection = {token,login:await connectGitHub(token)};
      show('Connected for this tab.');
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
