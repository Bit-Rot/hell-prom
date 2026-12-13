import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {openHarness} from '../tools/browser-harness.mjs';
import {dialogueGitHubFixture, mockCommit} from './fixtures/dialogue-publish.mjs';

const {browser, server, base} = await openHarness();
const live = process.env.EDITOR_URL;
const evidence = process.env.PUBLISH_EVIDENCE;
if (evidence) await mkdir(evidence, {recursive:true});

try {
  for (const [width, height] of [[1440,950], [390,844]]) {
    const page = await browser.newPage({viewport:{width,height}, hasTouch:width < 500});
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const {request, pushes} = await dialogueGitHubFixture();
    const fulfill = async route => {
      const call = route.request();
      const headers = call.headers();
      const response = await request(call.url(), {method:call.method(), body:call.postData(),
        headers:{Authorization:headers.authorization}});
      await route.fulfill({status:response.status, body:await response.text(),
        headers:{'Access-Control-Allow-Origin':'*', 'Content-Type':response.headers.get('content-type') ?? 'text/plain'}});
    };
    await page.route('https://api.github.com/**', fulfill);
    await page.route('https://bit-rot.github.io/hell-prom/**', fulfill);

    const token = 'fake-test-token';
    const passphrase = 'Dialogue studio test passphrase';
    const open = () => page.getByRole('button', {name:'Publish live', exact:true}).click();
    const dialog = page.getByRole('dialog', {name:'Publish game data'});
    const edited = 'I was heading home when the lights went out.';

    await page.goto(new URL('dialogue-editor.html', live ?? base).href);
    await page.getByRole('heading', {name:'Run opening', exact:true, level:2}).waitFor();
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'dark');
    await page.getByLabel('Search dialogue').fill('east exit');
    await page.getByRole('link', {name:/^East exit/}).click();
    await page.locator('#editor-content').getByRole('button',{name:'Dialogue line · count-me',exact:true}).click();
    await page.locator('#editor-content').getByLabel('Text', {exact:true}).first().fill(edited);
    await page.getByRole('button',{name:'GitHub',exact:true}).click();
    const setup = dialog.locator('.github-token-setup');
    await setup.getByText('Only select repositories',{exact:true}).waitFor();
    await setup.getByText('Read and write',{exact:true}).waitFor();
    const template = new URL(await setup.getByRole('link',{name:/fine-grained token form/}).getAttribute('href'));
    assert.equal(template.origin,'https://github.com');
    assert.equal(template.pathname,'/settings/personal-access-tokens/new');
    assert.equal(template.searchParams.get('target_name'),'Bit-Rot');
    assert.equal(template.searchParams.get('expires_in'),'30');
    assert.equal(template.searchParams.get('contents'),'write');
    await setup.getByText('Using a collaborator account?',{exact:true}).click();
    assert.equal(await setup.getByRole('link',{name:'create a classic token',exact:true}).getAttribute('href'),
      'https://github.com/settings/tokens/new');
    await setup.getByText('public_repo',{exact:true}).waitFor();
    if (evidence) await dialog.screenshot({path:join(evidence,'token-setup-' + width + '.png')});
    await dialog.getByLabel('GitHub access token').fill(token);
    await dialog.getByLabel('Remember this token on this browser').check();
    await dialog.getByLabel('Passphrase to unlock').fill(passphrase);
    await dialog.getByRole('button', {name:'Connect GitHub'}).click();
    await dialog.getByText('Connected as hell-prom-test').waitFor();
    assert.equal(pushes.length, 0);
    assert.equal(await page.evaluate(secret => JSON.stringify(localStorage).includes(secret), token), false);
    assert.equal(await page.evaluate(secret => JSON.stringify(localStorage).includes(secret), passphrase), false);
    assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem(
      'hell-prom.dialogue-studio.github-token.1')).encrypted));
    await page.reload();

    await open();
    assert.equal(await dialog.getByLabel('GitHub access token').isVisible(), false);
    await dialog.getByLabel('Passphrase', {exact:true}).fill('wrong test passphrase');
    await dialog.getByRole('button', {name:'Unlock token'}).click();
    await dialog.getByText('Could not unlock the saved token', {exact:false}).waitFor();
    await dialog.getByLabel('Passphrase', {exact:true}).fill(passphrase);
    await dialog.getByRole('button', {name:'Unlock token'}).click();
    await dialog.getByText('Connected as hell-prom-test').waitFor();
    await dialog.getByRole('button', {name:'Publish to GitHub'}).click();
    await dialog.getByText('Live on GitHub Pages.', {exact:true}).waitFor();
    assert.equal(await dialog.getByRole('link', {name:'View commit'}).getAttribute('href'),
      'https://github.com/Bit-Rot/hell-prom/commit/' + mockCommit);
    assert.equal(pushes.length, 1);
    const files = pushes[0].fileChanges.additions;
    assert.equal(files.length, 2);
    assert.ok(files.some(file => file.path === 'content/dialogue/camp-east-exit.yml' &&
      Buffer.from(file.contents, 'base64').toString('utf8').includes(edited)));
    assert.equal(await page.getByRole('button', {name:'Publish live', exact:true}).isDisabled(), true);
    if (evidence) await page.screenshot({path:join(evidence, 'published-' + width + '.png')});
    await dialog.getByRole('button', {name:'Disconnect', exact:false}).click();
    assert.equal(await page.evaluate(() => localStorage.getItem('hell-prom.dialogue-studio.github-token.1')), null);
    await dialog.getByRole('button', {name:'Close publishing'}).click();
    if (evidence) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({path:join(evidence, 'dark-studio-' + width + '.png')});
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Dark Studio and simulated publish passed at ' + width + ' × ' + height +
      (live ? ' on GitHub Pages.' : ' in local Chromium.'));
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
