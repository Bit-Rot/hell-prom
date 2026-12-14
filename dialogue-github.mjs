import {createDialogueSource} from './dialogue-source.mjs';
import {planStudioEdits} from './studio-source.mjs';
import {decodeBase64, sameBytes} from './studio-portraits.mjs';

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
    root, pathOf, paths:() => [...files.keys()],
    list(directory) {
      const prefix = pathOf(directory);
      return [...files.keys()].filter(path => path.startsWith(prefix))
        .map(path => path.slice(prefix.length)).filter(path => !path.includes('/'));
    },
    check(url) {
      if (!files.has(pathOf(url))) throw new Error('Missing asset on main: ' + pathOf(url));
    },
    readBytes(url) {
      const path = pathOf(url);
      if (!files.has(path)) return null;
      if (!reads.has(path)) reads.set(path, (async () => {
        const blob = await call(repoPath + '/git/blobs/' + files.get(path));
        if (blob.encoding !== 'base64') throw new Error('GitHub returned an unexpected file encoding.');
        return decodeBase64(blob.content);
      })());
      return reads.get(path);
    },
    async read(url) {
      const bytes = await this.readBytes(url);
      return bytes === null ? null : new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    },
  };
}

function additionsFor(files) {
  return [...files].map(([path,content]) => {
    if (typeof content !== 'string') return {path,contents:content.base64};
    const bytes = new TextEncoder().encode(content);
    let binary = '';
    for (let index = 0; index < bytes.length; index += 16384) {
      binary += String.fromCharCode(...bytes.subarray(index,index+16384));
    }
    return {path,contents:btoa(binary)};
  });
}

async function commitFiles(call,head,files,headline) {
  const response = await call('/graphql','POST',{
    query:'mutation PublishData($input:CreateCommitOnBranchInput!) {' +
      'createCommitOnBranch(input:$input) { commit { oid } } }',
    variables:{input:{
      branch:{repositoryNameWithOwner:repository,branchName:branch},
      expectedHeadOid:head,
      message:{headline},
      fileChanges:{additions:additionsFor(files)},
    }},
  });
  if (response.errors?.length) throw new Error('GitHub rejected the commit. Check Contents write access and branch rules.');
  return requireSHA(response.data?.createCommitOnBranch?.commit?.oid);
}

async function sourceAt(call,head) {
  const parent = await call(repoPath + '/git/commits/' + head);
  const baseTree = requireSHA(parent.tree?.sha);
  const tree = await call(repoPath + '/git/trees/' + baseTree + '?recursive=1');
  if (tree.truncated) throw new Error('GitHub returned an incomplete repository tree. Try again later.');
  return repoSource(tree.tree,call);
}

const headOf = async call => requireSHA((await call(repoPath + '/git/ref/heads/' + branch)).object?.sha);

export async function publishStudio(token, edits, {request = fetch,onStep = () => {}} = {}) {
  const call = gitHub(token,request);
  const {parseDocument} = await import('./vendor/dialogue-yaml.mjs');
  for (let attempt = 0; attempt < 3; attempt++) {
    onStep(attempt ? 'Main advanced. Comparing your draft with the new head…' : 'Reading the latest game data from GitHub…');
    const head = await headOf(call);
    const source = await sourceAt(call,head);
    const {files,expected,snapshot} = await planStudioEdits(source,parseDocument,edits);
    const result = {snapshot,expected:[...expected]};
    if (!files.size) return {...result,sha:head,alreadyPublished:true};
    onStep('Committing the validated game data to main…');
    try {
      const sha = await commitFiles(call,head,files,'Publish game data from Hell-Prom Game Data Studio');
      return {...result,sha};
    } catch (error) {
      const latest = await headOf(call).catch(() => null);
      if (!latest || latest === head) throw error;
      if (attempt === 2) throw new Error('Main kept changing during publishing. Your draft is intact. Try again.');
    }
  }
}

export async function studioIsLive({sha,expected},request = fetch) {
  const results = await Promise.all(expected.map(async ([path,content]) => {
    const url = new URL(path,pages);
    url.searchParams.set('publish',requireSHA(sha));
    url.searchParams.set('check',String(Date.now()));
    const response = await request(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
    if (!response.ok) return false;
    if (typeof content === 'string') return await response.text() === content;
    return sameBytes(new Uint8Array(await response.arrayBuffer()),decodeBase64(content.base64));
  }));
  return results.every(Boolean);
}

export async function publishDialogue(token, edits, {request = fetch, onStep = () => {}} = {}) {
  const call = gitHub(token,request);
  onStep('Reading the latest dialogue from GitHub…');
  const head = await headOf(call);
  const source = await sourceAt(call,head);
  const {parseDocument} = await import('./vendor/dialogue-yaml.mjs');
  const plan = await createDialogueSource(source,parseDocument).planDialogueEdits(edits,{requireCurrent:true});
  const {scenes,combatDialogue} = plan.catalogue;
  const result = {scenes,combatDialogue,generated:plan.generated};
  if (!plan.files.size) return {...result,sha:head,alreadyPublished:true};
  onStep('Committing the dialogue to main…');
  try {
    const files = new Map([...plan.files].map(([href,content]) => [source.pathOf(new URL(href)),content]));
    const sha = await commitFiles(call,head,files,'Publish dialogue from Hell-Prom Dialogue Studio');
    return {...result,sha};
  } catch (error) {
    const current = await headOf(call).catch(() => null);
    if (current && current !== head) throw new Error('Main changed during publishing. Your draft is intact. Review it and try again.');
    throw error;
  }
}

export function dialogueIsLive({sha,generated},request = fetch) {
  return studioIsLive({sha,expected:[['dialogue-scenes.mjs',generated]]},request);
}
