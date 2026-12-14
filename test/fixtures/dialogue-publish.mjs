import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';

const root = new URL('../../',import.meta.url);
export const mockHead = 'a'.repeat(40);
export const mockCommit = 'c'.repeat(40);
const repoPath = '/repos/Bit-Rot/hell-prom';
const hash = text => createHash('sha1').update(text).digest('hex');

async function walk(directory) {
  const entries = await readdir(new URL(directory,root),{withFileTypes:true});
  const children = await Promise.all(entries.map(entry => {
    const path = directory + entry.name;
    return entry.isDirectory() ? walk(path + '/') : [path];
  }));
  return children.flat();
}

export async function dialogueGitHubFixture({race = false, autoDeploy = true, beforeCommit} = {}) {
  const paths = ['dialogue-scenes.mjs','eldritch-catalogue.mjs','game-data.mjs',
    ...await walk('content/'),...await walk('assets/')];
  const blobs = new Map(paths.map(path => [hash(path),{path}]));
  const initial = new Map(paths.map(path => [path,hash(path)]));
  const snapshots = new Map([[mockHead,initial]]);
  const trees = new Map([[hash(mockHead),initial]]);
  const pushes = [];
  let head = mockHead;
  let deployed = null;
  let beforeFirst = beforeCommit;

  function editMain(files,commit = hash(head + JSON.stringify(files))) {
    const next = new Map(snapshots.get(head));
    for (const [path,value] of Object.entries(files)) {
      const sha = createHash('sha1').update(path).update(value).digest('hex');
      next.set(path,sha);
      blobs.set(sha,{path,value});
    }
    snapshots.set(commit,next);
    trees.set(hash(commit),next);
    head = commit;
  }

  async function readBlob({path,value}) {
    return value ?? readFile(new URL(path,root));
  }

  const json = (value,status = 200) => new Response(JSON.stringify(value),
    {status,headers:{'Content-Type':'application/json'}});
  async function request(target, options = {}) {
    const url = new URL(target);
    if (url.hostname === 'bit-rot.github.io') {
      const path = url.pathname.slice('/hell-prom/'.length);
      const sha = snapshots.get(deployed)?.get(path);
      return sha ? new Response(await readBlob(blobs.get(sha))) : new Response('',{status:404});
    }
    if (url.hostname !== 'api.github.com' || !options.headers?.Authorization) return json({},401);
    if (url.pathname === '/user') return json({login:'hell-prom-test'});
    if (url.pathname === repoPath) return json({permissions:{push:true}});
    if (url.pathname === repoPath + '/git/ref/heads/main') return json({object:{sha:head}});
    if (url.pathname.startsWith(repoPath + '/git/commits/')) {
      const commit = url.pathname.split('/').at(-1);
      return snapshots.has(commit) ? json({tree:{sha:hash(commit)}}) : json({},404);
    }
    if (url.pathname.startsWith(repoPath + '/git/trees/')) {
      const tree = trees.get(url.pathname.split('/').at(-1));
      return tree ? json({tree:[...tree].map(([path,sha]) => ({sha,path,type:'blob',mode:'100644'}))}) : json({},404);
    }
    if (url.pathname.startsWith(repoPath + '/git/blobs/')) {
      const blob = blobs.get(url.pathname.split('/').at(-1));
      return blob ? json({encoding:'base64',content:Buffer.from(await readBlob(blob)).toString('base64')}) : json({},404);
    }
    if (url.pathname === '/graphql' && options.method === 'POST') {
      const {variables:{input}} = JSON.parse(options.body);
      if (race) editMain({},'d'.repeat(40));
      if (beforeFirst) {
        const callback = beforeFirst;
        beforeFirst = null;
        await callback(editMain);
      }
      if (input.expectedHeadOid !== head) return json({errors:[{message:'Branch head changed'}]});
      pushes.push(input);
      const commit = pushes.length === 1 ? mockCommit : hash(head + pushes.length);
      editMain(Object.fromEntries(input.fileChanges.additions.map(entry => [
        entry.path,Buffer.from(entry.contents,'base64'),
      ])),commit);
      if (autoDeploy) deployed = head;
      return json({data:{createCommitOnBranch:{commit:{oid:commit}}}});
    }
    return json({},404);
  }
  return {request,pushes,editMain,deploy:() => { deployed = head; }};
}
