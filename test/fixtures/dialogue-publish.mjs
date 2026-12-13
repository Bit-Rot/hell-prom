import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
export const mockHead = 'a'.repeat(40);
export const mockCommit = 'c'.repeat(40);
const tree = 'b'.repeat(40);
const repoPath = '/repos/Bit-Rot/hell-prom';

async function walk(directory) {
  const entries = await readdir(new URL(directory, root), {withFileTypes:true});
  const children = await Promise.all(entries.map(entry => {
    const path = directory + entry.name;
    return entry.isDirectory() ? walk(path + '/') : [path];
  }));
  return children.flat();
}

export async function dialogueGitHubFixture({race = false} = {}) {
  const paths = ['dialogue-scenes.mjs', ...await walk('content/dialogue/'), ...await walk('content/combat-dialogue/'),
    ...await walk('assets/')];
  const bySHA = new Map(paths.map(path => [createHash('sha1').update(path).digest('hex'), path]));
  const indexes = [...bySHA].map(([sha,path]) => ({sha,path,type:'blob',mode:'100644'}));
  const pushes = [];
  let head = mockHead;
  let served = null;

  const json = (value, status = 200) => new Response(JSON.stringify(value),
    {status, headers:{'Content-Type':'application/json'}});
  async function request(target, options = {}) {
    const url = new URL(target);
    if (url.hostname === 'bit-rot.github.io') {
      return served ? new Response(served) : new Response('', {status:404});
    }
    if (url.hostname !== 'api.github.com' || !options.headers?.Authorization) return json({}, 401);
    if (url.pathname === '/user') return json({login:'hell-prom-test'});
    if (url.pathname === repoPath) return json({permissions:{push:true}});
    if (url.pathname === repoPath + '/git/ref/heads/main') return json({object:{sha:head}});
    if (url.pathname === repoPath + '/git/commits/' + mockHead) return json({tree:{sha:tree}});
    if (url.pathname === repoPath + '/git/trees/' + tree) return json({tree:indexes});
    if (url.pathname.startsWith(repoPath + '/git/blobs/')) {
      const file = bySHA.get(url.pathname.split('/').at(-1));
      return file ? json({encoding:'base64',content:(await readFile(new URL(file, root))).toString('base64')}) : json({}, 404);
    }
    if (url.pathname === '/graphql' && options.method === 'POST') {
      const {variables:{input}} = JSON.parse(options.body);
      if (race) head = 'd'.repeat(40);
      if (input.expectedHeadOid !== head) return json({errors:[{message:'Branch head changed'}]});
      pushes.push(input);
      served = Buffer.from(input.fileChanges.additions.find(entry => entry.path === 'dialogue-scenes.mjs').contents,
        'base64').toString('utf8');
      head = mockCommit;
      return json({data:{createCommitOnBranch:{commit:{oid:mockCommit}}}});
    }
    return json({}, 404);
  }
  return {request, pushes};
}
