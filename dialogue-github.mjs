import {createDialogueSource} from './dialogue-source.mjs';

export const repository = 'Bit-Rot/hell-prom';
export const branch = 'main';
export const pages = 'https://bit-rot.github.io/hell-prom/';
const apiRoot = 'https://api.github.com';
const repoPath = '/repos/' + repository;
const shaPattern = /^[0-9a-f]{40}$/;

class GitHubError extends Error {
  constructor(status, method) {
    const messages = {
      401:'GitHub rejected the token. Reconnect with a valid token.',
      403:'GitHub denied this request. Check Contents write access and the branch rules for main.',
      404:'GitHub could not find this resource. Check the token’s access to ' + repository + '.',
      409:'GitHub reported a conflict. Check main and retry.',
      422:'GitHub rejected the branch or commit update. Check the rules for main.',
      429:'GitHub is rate limiting requests. Wait a minute and retry.',
    };
    super(messages[status] ?? 'GitHub returned HTTP ' + status + ' during ' + method + '.');
    this.status = status;
  }
}

function gitHub(token, request) {
  return async (path, method = 'GET', json) => {
    const response = await request(apiRoot + path, {
      method, redirect:'error', credentials:'omit', cache:'no-store', signal:AbortSignal.timeout(20000),
      headers:{
        Authorization:'Bearer ' + token,
        Accept:'application/vnd.github+json',
        'X-GitHub-Api-Version':'2022-11-28',
        ...(json ? {'Content-Type':'application/json'} : {}),
      },
      ...(json ? {body:JSON.stringify(json)} : {}),
    });
    if (!response.ok) throw new GitHubError(response.status, method);
    return response.json();
  };
}

function requireSHA(value) {
  if (typeof value !== 'string' || !shaPattern.test(value)) throw new Error('GitHub returned an invalid object ID.');
  return value;
}

export async function connectGitHub(token, request = fetch) {
  const call = gitHub(token, request);
  const user = await call('/user');
  const repo = await call(repoPath);
  if (!user.login || !repo.permissions?.push) {
    throw new Error('This GitHub account needs write access to ' + repository + '.');
  }
  return user.login;
}

function repoSource(tree, call) {
  const root = new URL(pages);
  const files = new Map(tree.filter(entry => entry.type === 'blob' && entry.mode !== '120000')
    .map(entry => [entry.path, requireSHA(entry.sha)]));
  const pathOf = url => url.pathname.slice(root.pathname.length);
  const reads = new Map();

  return {
    root, pathOf,
    list(directory) {
      const prefix = pathOf(directory);
      return [...files.keys()].filter(path => path.startsWith(prefix))
        .map(path => path.slice(prefix.length)).filter(path => !path.includes('/'));
    },
    check(url) {
      if (!files.has(pathOf(url))) throw new Error('Missing asset on main: ' + pathOf(url));
    },
    read(url) {
      const path = pathOf(url);
      if (!files.has(path)) return null;
      if (!reads.has(path)) reads.set(path, (async () => {
        const blob = await call(repoPath + '/git/blobs/' + files.get(path));
        if (blob.encoding !== 'base64') throw new Error('GitHub returned an unexpected file encoding.');
        const bytes = Uint8Array.from(atob(blob.content), character => character.charCodeAt(0));
        return new TextDecoder('utf-8', {fatal:true}).decode(bytes);
      })());
      return reads.get(path);
    },
  };
}

export async function publishDialogue(token, edits, {request = fetch, onStep = () => {}} = {}) {
  const call = gitHub(token, request);
  const getHead = async () => requireSHA((await call(repoPath + '/git/ref/heads/' + branch)).object?.sha);
  onStep('Reading the latest dialogue from GitHub…');
  const head = await getHead();
  const parent = await call(repoPath + '/git/commits/' + head);
  const baseTree = requireSHA(parent.tree?.sha);
  const tree = await call(repoPath + '/git/trees/' + baseTree + '?recursive=1');
  if (tree.truncated) throw new Error('GitHub returned an incomplete repository tree. Try again later.');
  const source = repoSource(tree.tree, call);
  const {parseDocument} = await import('./vendor/dialogue-yaml.mjs');
  const plan = await createDialogueSource(source, parseDocument).planDialogueEdits(edits, {requireCurrent:true});
  const {scenes, combatDialogue} = plan.catalogue;
  const result = {scenes, combatDialogue, generated:plan.generated};
  if (!plan.files.size) return {...result, sha:head, alreadyPublished:true};

  onStep('Committing the dialogue to main…');
  const additions = [...plan.files].map(([href, content]) => {
    const bytes = new TextEncoder().encode(content);
    let binary = '';
    for (let index = 0; index < bytes.length; index += 16384) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 16384));
    }
    return {path:source.pathOf(new URL(href)), contents:btoa(binary)};
  });
  try {
    const response = await call('/graphql', 'POST', {
      query:'mutation PublishDialogue($input:CreateCommitOnBranchInput!) {' +
        'createCommitOnBranch(input:$input) { commit { oid } } }',
      variables:{input:{
        branch:{repositoryNameWithOwner:repository, branchName:branch},
        expectedHeadOid:head,
        message:{headline:'Publish dialogue from Hell-Prom Dialogue Studio'},
        fileChanges:{additions},
      }},
    });
    if (response.errors?.length) throw new Error('GitHub rejected the commit. Check Contents write access and branch rules.');
    return {...result, sha:requireSHA(response.data?.createCommitOnBranch?.commit?.oid)};
  } catch (error) {
    const current = await getHead().catch(() => null);
    if (current && current !== head) throw new Error('Main changed during publishing. Your draft is intact. Review it and try again.');
    throw error;
  }
}

export async function dialogueIsLive({sha, generated}, request = fetch) {
  const url = new URL('dialogue-scenes.mjs', pages);
  url.searchParams.set('publish', requireSHA(sha));
  url.searchParams.set('check', String(Date.now()));
  const response = await request(url, {cache:'no-store', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(8000)});
  return response.ok && await response.text() === generated;
}
