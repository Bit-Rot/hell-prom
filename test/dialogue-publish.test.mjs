import assert from 'node:assert/strict';
import {test} from 'node:test';
import {combatDialogue, dialogueScenes} from '../dialogue-scenes.mjs';
import {makeDialogueEdits} from '../dialogue-edits.mjs';
import {connectGitHub, dialogueIsLive, publishDialogue} from '../dialogue-github.mjs';
import {sealToken, unlockToken} from '../dialogue-token.mjs';
import {dialogueGitHubFixture, mockCommit, mockHead} from './fixtures/dialogue-publish.mjs';

const token = 'test-credential-not-a-github-token';
const passphrase = 'test only distinct passphrase';
const base = {scenes:dialogueScenes, combatDialogue};
const line = 'The stones are dry here. Let’s move.';

function edits() {
  const draft = structuredClone(base);
  draft.combatDialogue['parish-candlewater'].brock[0] = line;
  return makeDialogueEdits(base, draft);
}

test('the publisher sends one atomic commit with validated source and game catalogue', async () => {
  const {request, pushes} = await dialogueGitHubFixture();
  assert.equal(await connectGitHub(token, request), 'hell-prom-test');
  const result = await publishDialogue(token, edits(), {request});
  assert.equal(result.sha, mockCommit);
  assert.deepEqual(pushes[0].branch, {repositoryNameWithOwner:'Bit-Rot/hell-prom', branchName:'main'});
  assert.equal(pushes[0].expectedHeadOid, mockHead);
  assert.equal(pushes.length, 1);
  const files = Object.fromEntries(pushes[0].fileChanges.additions.map(({path, contents}) =>
    [path, Buffer.from(contents, 'base64').toString('utf8')]));
  assert.deepEqual(Object.keys(files).sort(), ['content/combat-dialogue/parish.yml', 'dialogue-scenes.mjs']);
  assert.match(files['content/combat-dialogue/parish.yml'], new RegExp(line));
  assert.equal(files['dialogue-scenes.mjs'], result.generated);
  assert.equal(result.combatDialogue['parish-candlewater'].brock[0], line);
  assert.equal(await dialogueIsLive(result, (url, options) => {
    assert.equal(new URL(url).origin, 'https://bit-rot.github.io');
    assert.equal(options.headers, undefined);
    return request(url, options);
  }), true);
});

test('a concurrent change to main rejects the commit and leaves the draft intact', async () => {
  const {request, pushes} = await dialogueGitHubFixture({race:true});
  const pending = edits();
  const original = structuredClone(pending);
  await assert.rejects(publishDialogue(token, pending, {request}), /Main changed during publishing/);
  assert.deepEqual(pending, original);
  assert.deepEqual(pushes, []);
});

test('a draft based on changed dialogue is rejected before the publish request', async () => {
  const {request, pushes} = await dialogueGitHubFixture();
  const pending = edits();
  pending.combat[0].before = structuredClone(pending.combat[0].before);
  pending.combat[0].before.brock[0] = 'An outdated line.';
  await assert.rejects(publishDialogue(token, pending, {request}), /changed since this draft was exported/);
  assert.deepEqual(pushes, []);
});

test('remembered GitHub tokens use encrypted storage and require the passphrase to unlock', async () => {
  const vault = await sealToken(token, passphrase);
  assert.equal(JSON.stringify(vault).includes(token), false);
  assert.equal(Object.hasOwn(vault, 'key'), false);
  assert.equal(await unlockToken(vault, passphrase), token);
  await assert.rejects(unlockToken(vault, 'invalid passphrase'), /Could not unlock/);
  const second = await sealToken(token, passphrase);
  assert.notEqual(second.salt, vault.salt);
  assert.notEqual(second.iv, vault.iv);
});
